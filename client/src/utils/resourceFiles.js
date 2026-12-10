export const resourceFileExtensions = {
  'application/pdf': 'PDF',
  'application/vnd.ms-powerpoint': 'PPT',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPTX',
  'application/msword': 'DOC',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'text/plain': 'TXT'
};

export function getResourceFilename(resource) {
  const extension = resourceFileExtensions[resource.fileType]?.toLowerCase() || 'file';
  const safeTitle = (resource.title || 'resource')
    .normalize('NFKD')
    .replace(/[^\w .-]/g, '')
    .trim()
    .replace(/[ .]+/g, '-')
    .slice(0, 100) || 'resource';
  return `${safeTitle}.${extension}`;
}

export async function getApiErrorMessage(error, fallback) {
  if (error.response?.data instanceof Blob) {
    try {
      const payload = JSON.parse(await error.response.data.text());
      return payload.message || fallback;
    } catch {
      return fallback;
    }
  }
  return error.response?.data?.message || fallback;
}

export async function downloadResourceFile(api, resource) {
  const { data } = await api.get(`/resources/${resource._id}/download`, {
    responseType: 'blob',
    timeout: 60000
  });
  const url = URL.createObjectURL(new Blob([data], { type: resource.fileType }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = getResourceFilename(resource);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
