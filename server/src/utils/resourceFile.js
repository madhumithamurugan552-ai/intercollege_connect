import path from 'node:path';
import { AppError } from './AppError.js';

export const MAX_RESOURCE_SIZE = 15 * 1024 * 1024;
export const RESOURCE_MIME_BY_EXTENSION = Object.freeze({
  '.pdf': 'application/pdf',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain'
});

const officeExtensions = new Set(['.pdf', '.ppt', '.pptx', '.doc', '.docx', '.txt', '.exe', '.dll', '.js', '.html', '.htm', '.zip', '.bat', '.cmd', '.msi', '.com', '.sh']);

export function getSafeUploadName(originalName, fileMimeType) {
  const basename = String(originalName || '').split(/[\\/]/).pop() || '';
  const extension = path.extname(basename).toLowerCase();
  const mimeType = RESOURCE_MIME_BY_EXTENSION[extension];
  if (!mimeType) throw new AppError('Only PDF, PPT, PPTX, DOC, DOCX, and TXT files are supported.', 400);
  if (mimeType !== fileMimeType) throw new AppError('The file extension and MIME type do not match.', 400);

  const innerExtension = path.extname(basename.slice(0, -extension.length)).toLowerCase();
  if (officeExtensions.has(innerExtension)) {
    throw new AppError('Files with double extensions are not allowed.', 400);
  }

  const safeBase = path.basename(basename, extension)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 70) || 'resource';

  return { extension, mimeType, safeName: `${safeBase}${extension}` };
}

function isZip(buffer) {
  return buffer.length >= 4
    && buffer[0] === 0x50
    && buffer[1] === 0x4b
    && [0x03, 0x05, 0x07].includes(buffer[2])
    && [0x04, 0x06, 0x08].includes(buffer[3]);
}

function isCompoundFile(buffer) {
  return buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
}

function isUtfText(buffer) {
  try {
    const utf16 = buffer[0] === 0xff && buffer[1] === 0xfe;
    const utf8 = buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf;
    const text = new TextDecoder(utf16 ? 'utf-16le' : 'utf-8', { fatal: true })
      .decode(buffer.subarray(utf16 ? 2 : utf8 ? 3 : 0));
    return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text);
  } catch {
    return false;
  }
}

export function validateResourceFile(file) {
  const { extension } = getSafeUploadName(file.originalname, file.mimetype);
  const buffer = file.buffer;
  if (!buffer.length) throw new AppError('Empty files cannot be uploaded.', 400);
  let valid = false;

  if (extension === '.pdf') {
    valid = buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  } else if (extension === '.doc' || extension === '.ppt') {
    const marker = extension === '.doc' ? 'WordDocument' : 'PowerPoint Document';
    valid = isCompoundFile(buffer) && buffer.includes(Buffer.from(marker, 'utf16le'));
  } else if (extension === '.docx') {
    valid = isZip(buffer) && buffer.includes(Buffer.from('word/document.xml'));
  } else if (extension === '.pptx') {
    valid = isZip(buffer) && buffer.includes(Buffer.from('ppt/presentation.xml'));
  } else if (extension === '.txt') {
    valid = isUtfText(buffer);
  }

  if (!valid) throw new AppError('The file content does not match its extension or supported document type.', 400);
}
