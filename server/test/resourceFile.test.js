import test from 'node:test';
import assert from 'node:assert/strict';
import { getSafeUploadName, MAX_RESOURCE_SIZE, validateResourceFile } from '../src/utils/resourceFile.js';

const signature = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const zipStart = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0]);
const file = (originalname, mimetype, buffer) => ({ originalname, mimetype, buffer, size: buffer.length });

test('accepts each supported resource format when its MIME and signature agree', () => {
  const validFiles = [
    file('notes.pdf', 'application/pdf', Buffer.from('%PDF-1.7 sample')),
    file('slides.ppt', 'application/vnd.ms-powerpoint', Buffer.concat([signature, Buffer.from('PowerPoint Document', 'utf16le')])),
    file('slides.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', Buffer.concat([zipStart, Buffer.from('ppt/presentation.xml')])),
    file('report.doc', 'application/msword', Buffer.concat([signature, Buffer.from('WordDocument', 'utf16le')])),
    file('report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Buffer.concat([zipStart, Buffer.from('word/document.xml')])),
    file('readme.txt', 'text/plain', Buffer.from('Plain text resource\n'))
  ];

  validFiles.forEach((upload) => assert.doesNotThrow(() => validateResourceFile(upload), upload.originalname));
});

test('rejects MIME mismatches, disguised files, and double extensions', () => {
  assert.throws(
    () => getSafeUploadName('notes.pdf', 'text/plain'),
    /extension and MIME type do not match/
  );
  assert.throws(
    () => getSafeUploadName('payload.exe.pdf', 'application/pdf'),
    /double extensions/
  );
  assert.throws(
    () => validateResourceFile(file('fake.pdf', 'application/pdf', Buffer.from('not a PDF'))),
    /content does not match/
  );
  assert.throws(
    () => validateResourceFile(file('empty.txt', 'text/plain', Buffer.alloc(0))),
    /Empty files/
  );
});

test('enforces the 15 MB in-memory upload limit', () => {
  assert.equal(MAX_RESOURCE_SIZE, 15 * 1024 * 1024);
});
