import { inflateSync } from "fflate";

const MAX_XLSX_ENTRY_BYTES = 10 * 1024 * 1024;
const MAX_XLSX_TOTAL_XML_BYTES = 30 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2_000;
const MAX_WORKSHEET_ROWS = 50_000;
const MAX_WORKSHEET_COLUMNS = 512;
const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50;
const LOCAL_FILE_SIGNATURE = 0x04034b50;
const CRC32_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc >>> 0;
});
const RELATIONSHIP_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

type ZipEntry = {
  name: string;
  compression: number;
  flags: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

type PackageRelationship = { id: string; type: string; target: string; targetMode: string };

/** Decode just the XML parts needed for the first worksheet of a standard XLSX workbook. */
export function parseXlsxRows(bytes: Uint8Array): string[][] {
  const { entries, view, centralDirectoryOffset } = readZipDirectory(bytes);
  let extractedXmlBytes = 0;
  const xmlCache = new Map<string, Document>();

  const readXml = (path: string): Document => {
    const cached = xmlCache.get(path);
    if (cached) return cached;
    const entry = entries.get(path);
    if (!entry) throw new Error(`The Excel workbook is missing “${path}”.`);
    if (entry.uncompressedSize > MAX_XLSX_ENTRY_BYTES) {
      throw new Error("An Excel workbook part is larger than the 10 MB safety limit.");
    }
    extractedXmlBytes += entry.uncompressedSize;
    if (extractedXmlBytes > MAX_XLSX_TOTAL_XML_BYTES) {
      throw new Error("This Excel workbook expands beyond the supported size. Split the sheet and try again.");
    }
    const xml = decodeXml(extractZipEntry(bytes, view, centralDirectoryOffset, entry));
    const document = parseXmlDocument(xml);
    xmlCache.set(path, document);
    return document;
  };

  let workbookPath = "xl/workbook.xml";
  const rootRelationshipsPath = "_rels/.rels";
  if (entries.has(rootRelationshipsPath)) {
    const rootRelationships = readRelationships(readXml(rootRelationshipsPath));
    const officeDocument = rootRelationships.find((relationship) => relationship.type.endsWith("/officeDocument"));
    if (officeDocument) workbookPath = resolveRelationshipTarget("", officeDocument.target, officeDocument.targetMode);
  }

  const workbook = readXml(workbookPath);
  const workbookRelationshipsPath = relationshipPartPath(workbookPath);
  const workbookRelationships = readRelationships(readXml(workbookRelationshipsPath));
  const sheetElements = elementsByLocalName(workbook, "sheet");
  let worksheetPath: string | undefined;
  let sharedStringsPath: string | undefined;

  for (const relationship of workbookRelationships) {
    if (relationship.type.endsWith("/sharedStrings")) {
      sharedStringsPath = resolveRelationshipTarget(workbookPath, relationship.target, relationship.targetMode);
    }
  }

  for (const sheet of sheetElements) {
    const relationshipId = attributeByLocalName(sheet, "id");
    if (!relationshipId) continue;
    const relationship = workbookRelationships.find((item) => item.id === relationshipId && item.type.endsWith("/worksheet"));
    if (!relationship) continue;
    worksheetPath = resolveRelationshipTarget(workbookPath, relationship.target, relationship.targetMode);
    break;
  }
  if (!worksheetPath) throw new Error("No worksheet could be found in this Excel workbook.");

  if (!sharedStringsPath) {
    const defaultSharedStringsPath = `${directoryOf(workbookPath)}sharedStrings.xml`;
    if (entries.has(defaultSharedStringsPath)) sharedStringsPath = defaultSharedStringsPath;
  }
  const sharedStrings = sharedStringsPath ? parseSharedStrings(readXml(sharedStringsPath)) : [];
  return parseWorksheetRows(readXml(worksheetPath), sharedStrings);
}

function readZipDirectory(bytes: Uint8Array): { entries: Map<string, ZipEntry>; view: DataView; centralDirectoryOffset: number } {
  if (bytes.byteLength < 22) throw new Error("This file is not a valid Excel XLSX workbook.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimumEocd = Math.max(0, bytes.byteLength - 22 - 0xffff);
  let eocdOffset = -1;

  for (let offset = bytes.byteLength - 22; offset >= minimumEocd; offset -= 1) {
    if (view.getUint32(offset, true) !== EOCD_SIGNATURE) continue;
    const commentLength = view.getUint16(offset + 20, true);
    if (offset + 22 + commentLength === bytes.byteLength) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error("This file is not a valid Excel XLSX workbook.");

  const diskNumber = view.getUint16(eocdOffset + 4, true);
  const centralDirectoryDisk = view.getUint16(eocdOffset + 6, true);
  const entriesOnDisk = view.getUint16(eocdOffset + 8, true);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const centralDirectorySize = view.getUint32(eocdOffset + 12, true);
  const centralDirectoryOffset = view.getUint32(eocdOffset + 16, true);
  const centralDirectoryEnd = centralDirectoryOffset + centralDirectorySize;

  if (diskNumber !== 0 || centralDirectoryDisk !== 0 || entriesOnDisk !== entryCount || entryCount === 0xffff || centralDirectoryOffset === 0xffffffff || centralDirectorySize === 0xffffffff) {
    throw new Error("Multi-disk and ZIP64 Excel workbooks are not supported.");
  }
  if (entryCount > MAX_ZIP_ENTRIES || centralDirectoryEnd > eocdOffset || centralDirectoryOffset > bytes.byteLength) {
    throw new Error("This Excel workbook has an invalid or oversized ZIP directory.");
  }

  const entries = new Map<string, ZipEntry>();
  let offset = centralDirectoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > centralDirectoryEnd || view.getUint32(offset, true) !== CENTRAL_DIRECTORY_SIGNATURE) {
      throw new Error("This Excel workbook has a damaged ZIP directory.");
    }
    const flags = view.getUint16(offset + 8, true);
    const compression = view.getUint16(offset + 10, true);
    const crc32 = view.getUint32(offset + 16, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const diskStart = view.getUint16(offset + 34, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const recordEnd = offset + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > centralDirectoryEnd || diskStart !== 0 || localHeaderOffset === 0xffffffff) {
      throw new Error("This Excel workbook has an invalid ZIP entry.");
    }
    if (flags & 0x1) throw new Error("Encrypted Excel workbooks cannot be imported.");
    const name = decodeFileName(bytes.subarray(offset + 46, offset + 46 + nameLength), flags);
    if (!name || name.includes("\0") || name.includes("\\")) throw new Error("This Excel workbook has an invalid file path.");
    if (entries.has(name)) throw new Error("This Excel workbook contains duplicate ZIP entry names.");

    entries.set(name, { name, compression, flags, crc32, compressedSize, uncompressedSize, localHeaderOffset });
    offset = recordEnd;
  }
  if (offset !== centralDirectoryEnd) throw new Error("This Excel workbook has an invalid ZIP directory length.");
  return { entries, view, centralDirectoryOffset };
}

function extractZipEntry(bytes: Uint8Array, view: DataView, centralDirectoryOffset: number, entry: ZipEntry): Uint8Array {
  const offset = entry.localHeaderOffset;
  if (offset + 30 > centralDirectoryOffset || view.getUint32(offset, true) !== LOCAL_FILE_SIGNATURE) {
    throw new Error("This Excel workbook has a damaged local ZIP entry.");
  }
  const localFlags = view.getUint16(offset + 6, true);
  const localCompression = view.getUint16(offset + 8, true);
  const localNameLength = view.getUint16(offset + 26, true);
  const localExtraLength = view.getUint16(offset + 28, true);
  const dataOffset = offset + 30 + localNameLength + localExtraLength;
  const dataEnd = dataOffset + entry.compressedSize;
  if (localFlags & 0x1 || localCompression !== entry.compression || dataEnd > centralDirectoryOffset || dataEnd > bytes.byteLength) {
    throw new Error("This Excel workbook has a damaged or unsupported ZIP entry.");
  }
  const localName = decodeFileName(bytes.subarray(offset + 30, offset + 30 + localNameLength), localFlags);
  if (localName !== entry.name) throw new Error("This Excel workbook has inconsistent ZIP entry names.");

  const compressed = bytes.subarray(dataOffset, dataEnd);
  let result: Uint8Array;
  if (entry.compression === 0) {
    if (entry.compressedSize !== entry.uncompressedSize) throw new Error("This Excel workbook contains an invalid stored file.");
    result = compressed.slice();
  } else if (entry.compression === 8) {
    try {
      // One extra output byte reveals a dishonest size field without allocating unbounded output.
      result = inflateSync(compressed, { out: new Uint8Array(entry.uncompressedSize + 1) });
    } catch {
      throw new Error("This Excel workbook is corrupt or uses invalid compression data.");
    }
  } else {
    throw new Error("This Excel workbook uses an unsupported compression format.");
  }

  if (result.byteLength !== entry.uncompressedSize || crc32Of(result) !== entry.crc32) {
    throw new Error("This Excel workbook contains a corrupt or inconsistent ZIP entry.");
  }
  return result;
}

function parseXmlDocument(xml: string): Document {
  if (/<!\s*(?:DOCTYPE|ENTITY)/i.test(xml)) throw new Error("This Excel workbook contains unsupported XML declarations.");
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0 || !document.documentElement) {
    throw new Error("This Excel workbook contains invalid XML.");
  }
  return document;
}

function readRelationships(document: Document): PackageRelationship[] {
  return elementsByLocalName(document, "Relationship").map((element) => ({
    id: element.getAttribute("Id") ?? "",
    type: element.getAttribute("Type") ?? "",
    target: element.getAttribute("Target") ?? "",
    targetMode: element.getAttribute("TargetMode") ?? "",
  }));
}

function resolveRelationshipTarget(sourcePath: string, target: string, targetMode: string): string {
  if (!target || targetMode.toLowerCase() === "external" || target.includes("\\") || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) {
    throw new Error("This Excel workbook contains an unsupported relationship target.");
  }
  let decodedTarget: string;
  try {
    decodedTarget = decodeURIComponent(target);
  } catch {
    throw new Error("This Excel workbook contains an invalid relationship target.");
  }
  if (decodedTarget.includes("\\") || decodedTarget.includes("\0") || decodedTarget.includes("?") || decodedTarget.includes("#")) {
    throw new Error("This Excel workbook contains an invalid relationship target.");
  }

  const parts = decodedTarget.startsWith("/") ? [] : directoryOf(sourcePath).split("/").filter(Boolean);
  for (const part of decodedTarget.replace(/^\//, "").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (parts.length === 0) throw new Error("This Excel workbook contains an invalid relationship path.");
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  if (parts.length === 0) throw new Error("This Excel workbook contains an invalid relationship path.");
  return parts.join("/");
}

function relationshipPartPath(sourcePath: string): string {
  const slash = sourcePath.lastIndexOf("/");
  const directory = slash < 0 ? "" : `${sourcePath.slice(0, slash + 1)}`;
  const baseName = sourcePath.slice(slash + 1);
  return `${directory}_rels/${baseName}.rels`;
}

function directoryOf(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash + 1);
}

function parseSharedStrings(document: Document): string[] {
  return elementsByLocalName(document, "si").map((item) =>
    elementsByLocalName(item, "t").map((text) => text.textContent ?? "").join(""),
  );
}

function parseWorksheetRows(document: Document, sharedStrings: string[]): string[][] {
  const sheetData = elementsByLocalName(document, "sheetData")[0];
  if (!sheetData) throw new Error("The first worksheet has no student rows to import.");
  const rowElements = directChildElements(sheetData, "row");
  if (rowElements.length > MAX_WORKSHEET_ROWS) throw new Error(`This worksheet exceeds the ${MAX_WORKSHEET_ROWS.toLocaleString()}-row import limit.`);

  const rowsByNumber = new Map<number, string[]>();
  let highestRow = 0;
  for (let index = 0; index < rowElements.length; index += 1) {
    const row = rowElements[index];
    const parsedNumber = Number.parseInt(row.getAttribute("r") ?? "", 10);
    const rowNumber = Number.isSafeInteger(parsedNumber) && parsedNumber > 0 ? parsedNumber : index + 1;
    if (rowNumber > MAX_WORKSHEET_ROWS) throw new Error(`This worksheet exceeds the ${MAX_WORKSHEET_ROWS.toLocaleString()}-row import limit.`);
    if (rowsByNumber.has(rowNumber)) throw new Error("This worksheet contains duplicate row references.");
    const values: string[] = [];
    let nextColumn = 1;
    for (const cell of directChildElements(row, "c")) {
      const reference = cell.getAttribute("r") ?? "";
      const columnNumber = reference ? columnFromCellReference(reference) : nextColumn;
      if (columnNumber > MAX_WORKSHEET_COLUMNS) {
        throw new Error(`This worksheet exceeds the ${MAX_WORKSHEET_COLUMNS}-column import limit.`);
      }
      values[columnNumber - 1] = readCellValue(cell, sharedStrings);
      nextColumn = columnNumber + 1;
    }
    rowsByNumber.set(rowNumber, values);
    highestRow = Math.max(highestRow, rowNumber);
  }

  return Array.from({ length: highestRow }, (_, index) => rowsByNumber.get(index + 1) ?? []);
}

function readCellValue(cell: Element, sharedStrings: string[]): string {
  const type = cell.getAttribute("t") ?? "";
  if (type === "inlineStr") {
    const inlineString = directChildElements(cell, "is")[0];
    return inlineString ? elementsByLocalName(inlineString, "t").map((text) => text.textContent ?? "").join("") : "";
  }
  const valueElement = directChildElements(cell, "v")[0];
  const value = valueElement?.textContent ?? "";
  if (type === "s") {
    const index = Number.parseInt(value, 10);
    if (!Number.isSafeInteger(index) || index < 0 || index >= sharedStrings.length) {
      throw new Error("This worksheet references an invalid shared-string value.");
    }
    return sharedStrings[index];
  }
  if (type === "b") return value === "1" ? "TRUE" : value === "0" ? "FALSE" : value;
  return value;
}

function columnFromCellReference(reference: string): number {
  const match = /^([A-Z]{1,3})[1-9][0-9]*$/i.exec(reference);
  if (!match) throw new Error("This worksheet contains an invalid cell reference.");
  let column = 0;
  for (const character of match[1].toUpperCase()) column = column * 26 + character.charCodeAt(0) - 64;
  if (column > MAX_WORKSHEET_COLUMNS) throw new Error(`This worksheet exceeds the ${MAX_WORKSHEET_COLUMNS}-column import limit.`);
  return column;
}

function directChildElements(parent: Element, localName: string): Element[] {
  return Array.from(parent.children).filter((element) => element.localName === localName);
}

function elementsByLocalName(parent: Document | Element, localName: string): Element[] {
  return Array.from(parent.getElementsByTagName("*")).filter((element) => element.localName === localName);
}

function attributeByLocalName(element: Element, localName: string): string | undefined {
  const attribute = Array.from(element.attributes).find((item) =>
    item.localName === localName && (item.namespaceURI === RELATIONSHIP_NAMESPACE || item.name === `r:${localName}`),
  );
  return attribute?.value;
}

function decodeFileName(bytes: Uint8Array, flags: number): string {
  try {
    return new TextDecoder(flags & 0x800 ? "utf-8" : "latin1", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("This Excel workbook contains an invalid ZIP file name.");
  }
}

function decodeXml(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  } catch {
    throw new Error("This Excel workbook contains XML that is not valid UTF-8.");
  }
}

function crc32Of(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}
