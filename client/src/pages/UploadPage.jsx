import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, Check, FileText, FileUp, LoaderCircle, Pencil, Presentation, Trash2, UploadCloud, X
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { formatCount } from '../utils/realData';

const maxFileSize = 15 * 1024 * 1024;
const allowedTypes = {
  '.pdf': 'application/pdf',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain'
};
const dangerousExtensions = new Set([
  ...Object.keys(allowedTypes).map((extension) => extension.slice(1)),
  'exe', 'dll', 'js', 'html', 'htm', 'zip', 'bat', 'cmd', 'msi', 'com', 'sh'
]);
const blankForm = {
  title: '',
  description: '',
  college: '',
  department: '',
  subject: '',
  category: '',
  company: '',
  academicYear: ''
};

function getFileExtension(fileName) {
  const lastDot = fileName.lastIndexOf('.');
  return lastDot < 0 ? '' : fileName.slice(lastDot).toLowerCase();
}

function fileValidationError(file) {
  const extension = getFileExtension(file.name);
  const basename = file.name.slice(0, -extension.length).toLowerCase();
  const innerExtension = getFileExtension(basename).slice(1);
  if (!allowedTypes[extension]) return 'Choose a PDF, PPT, PPTX, DOC, DOCX, or TXT file.';
  if (dangerousExtensions.has(innerExtension)) return 'Files with double extensions are not allowed.';
  if (file.type && file.type !== allowedTypes[extension]) return 'The file type does not match its extension.';
  if (!file.size) return 'The selected file is empty.';
  if (file.size > maxFileSize) return 'The maximum file size is 15 MB.';
  return '';
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function resourceCollege(resource) {
  if (!resource?.college) return null;
  return typeof resource.college === 'object'
    ? resource.college
    : { _id: resource.college, name: resource.college };
}

function resourceCategory(resource) {
  if (!resource?.category) return null;
  return typeof resource.category === 'object'
    ? resource.category
    : { _id: resource.category, name: resource.category };
}

function resourceFormValues(resource) {
  const college = resourceCollege(resource);
  const category = resourceCategory(resource);
  return {
    title: resource.title || '',
    description: resource.description || '',
    college: college?._id || '',
    department: resource.department || '',
    subject: resource.subject || '',
    category: category?._id || '',
    company: typeof resource.company === 'object' ? resource.company?.name || '' : resource.company || '',
    academicYear: String(resource.academicYear || '')
  };
}

export default function UploadPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const companyPrefill = searchParams.get('company') || '';
  const editResourceId = searchParams.get('edit') || '';
  const fileInput = useRef(null);
  const formElement = useRef(null);
  const editRequestHandled = useRef('');
  const autoFillAttempted = useRef(false);
  const formTouched = useRef(false);
  const [values, setValues] = useState({
    ...blankForm,
    college: user?.college?._id || '',
    department: user?.department || '',
    academicYear: String(user?.academicYear || ''),
    company: companyPrefill
  });
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [colleges, setColleges] = useState([]);
  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [pageError, setPageError] = useState('');
  const [metadataError, setMetadataError] = useState('');
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [uploadState, setUploadState] = useState('empty');
  const [progress, setProgress] = useState(0);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadResources = useCallback(async () => {
    setResourcesLoading(true);
    try {
      const { data } = await api.get('/resources/mine');
      setResources(data.resources || []);
      setPageError('');
    } catch (error) {
      setPageError(error.response?.data?.message || 'Your uploads could not be loaded.');
    } finally {
      setResourcesLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/colleges?limit=20'),
      api.get('/categories?limit=30')
    ]).then(([collegeResponse, categoryResponse]) => {
      if (!active) return;
      const availableColleges = collegeResponse.data.colleges || [];
      const currentCollege = typeof user?.college === 'object' ? user.college : null;
      if (currentCollege?._id && !availableColleges.some(({ _id }) => _id === currentCollege._id)) {
        availableColleges.unshift(currentCollege);
      }
      setColleges(availableColleges);
      setCategories(categoryResponse.data.categories || []);
      setValues((current) => ({
        ...current,
        college: current.college || currentCollege?._id || ''
      }));
    }).catch((error) => {
      if (active) setMetadataError(error.response?.data?.message || 'Colleges and categories could not be loaded.');
    }).finally(() => {
      if (active) setMetadataLoading(false);
    });
    loadResources();
    return () => { active = false; };
  }, [loadResources, user?.college]);

  useEffect(() => {
    if (resourcesLoading || autoFillAttempted.current || editResourceId) return;
    autoFillAttempted.current = true;
    const previousResource = resources[0];
    if (!previousResource || formTouched.current) return;

    const previousCollege = resourceCollege(previousResource);
    const previousCategory = resourceCategory(previousResource);
    if (previousCollege?._id) {
      setColleges((current) => current.some(({ _id }) => _id === previousCollege._id)
        ? current
        : [...current, previousCollege]);
    }
    if (previousCategory?._id) {
      setCategories((current) => current.some(({ _id }) => _id === previousCategory._id)
        ? current
        : [...current, previousCategory]);
    }
    const previousValues = resourceFormValues(previousResource);
    setValues({
      ...previousValues,
      company: companyPrefill || previousValues.company
    });
  }, [companyPrefill, editResourceId, resources, resourcesLoading]);

  useEffect(() => {
    const isPdf = file && (file.type === 'application/pdf' || getFileExtension(file.name) === '.pdf');
    if (!isPdf) {
      setPreviewUrl('');
      return undefined;
    }
    const source = file.type === 'application/pdf' ? file : new Blob([file], { type: 'application/pdf' });
    const url = URL.createObjectURL(source);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const categoriesByType = useMemo(() => ({
    academic: categories.filter(({ type }) => type === 'academic'),
    placement: categories.filter(({ type }) => type === 'placement')
  }), [categories]);

  const setField = (event) => {
    formTouched.current = true;
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const chooseFile = (candidate) => {
    if (!candidate) return;
    formTouched.current = true;
    const validationError = fileValidationError(candidate);
    if (validationError) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setFileError(validationError);
      setUploadState('error');
      return;
    }
    setFileError('');
    setFile(candidate);
    setUploadState('selected');
  };

  const resetForm = () => {
    const previousValues = resources[0] ? resourceFormValues(resources[0]) : null;
    setValues(previousValues
      ? { ...previousValues, company: companyPrefill || previousValues.company }
      : {
        ...blankForm,
        college: user?.college?._id || '',
        department: user?.department || '',
        academicYear: String(user?.academicYear || ''),
        company: companyPrefill
      });
    formTouched.current = false;
    setErrors({});
    setFile(null);
    setFileError('');
    setEditing(null);
    setProgress(0);
    setUploadState('empty');
    if (fileInput.current) fileInput.current.value = '';
  };

  const beginEdit = useCallback((resource) => {
    formTouched.current = true;
    const college = resourceCollege(resource);
    const category = resourceCategory(resource);
    if (college?._id && !colleges.some(({ _id }) => _id === college._id)) {
      setColleges((current) => [...current, college]);
    }
    setValues({
      title: resource.title || '',
      description: resource.description || '',
      college: college?._id || '',
      department: resource.department || '',
      subject: resource.subject || '',
      category: category?._id || '',
      company: typeof resource.company === 'object' ? resource.company?.name || '' : resource.company || '',
      academicYear: String(resource.academicYear || '')
    });
    setFile(null);
    setFileError('');
    setErrors({});
    setEditing(resource);
    setUploadState('selected');
    formElement.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [colleges]);

  useEffect(() => {
    if (!editResourceId || resourcesLoading || pageError || editRequestHandled.current === editResourceId) return;
    editRequestHandled.current = editResourceId;
    const resource = resources.find(({ _id }) => String(_id) === editResourceId);
    if (resource) beginEdit(resource);
    else setPageError('That upload could not be found in your account.');
  }, [beginEdit, editResourceId, pageError, resources, resourcesLoading]);

  const validateForm = () => {
    const nextErrors = {};
    for (const field of ['title', 'description', 'college', 'department', 'subject', 'category', 'academicYear']) {
      if (!String(values[field] || '').trim()) nextErrors[field] = 'This field is required.';
    }
    if (values.title.length > 180) nextErrors.title = 'Use 180 characters or fewer.';
    if (values.description.length > 5000) nextErrors.description = 'Use 5,000 characters or fewer.';
    if (values.academicYear && (Number(values.academicYear) < 1 || Number(values.academicYear) > 10)) {
      nextErrors.academicYear = 'Select a valid academic year.';
    }
    if (!editing && !file) setFileError('Choose a resource file to upload.');
    setErrors(nextErrors);
    return !Object.keys(nextErrors).length && (Boolean(file) || Boolean(editing));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validateForm()) {
      setUploadState(fileError || (!editing && !file) ? 'error' : 'selected');
      return;
    }

    const formData = new FormData();
    Object.entries(values).forEach(([key, value]) => {
      if (key !== 'company' || value.trim()) formData.append(key, value);
    });
    if (file) formData.append('file', file, file.name);

    setBusy(true);
    setProgress(0);
    setPageError('');
    setUploadState('uploading');
    try {
      await api.request({
        method: editing ? 'put' : 'post',
        url: editing ? `/resources/${editing._id}` : '/resources',
        data: formData,
        timeout: 60000,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded * 100) / event.total));
        }
      });
      if (editing) {
        showToast('Resource updated successfully.');
        resetForm();
        await loadResources();
      } else {
        setUploadState('success');
        showToast('Resource uploaded successfully.');
        await loadResources();
      }
    } catch (error) {
      setFileError(error.response?.data?.message || 'The resource could not be saved. Please try again.');
      setUploadState('error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.delete(`/resources/${deleting._id}`);
      setResources((current) => current.filter(({ _id }) => _id !== deleting._id));
      showToast('Resource deleted.');
      setDeleting(null);
    } catch (error) {
      setPageError(error.response?.data?.message || 'The resource could not be deleted.');
    } finally {
      setBusy(false);
    }
  };

  const renderField = (name, label, options = {}) => (
    <label className={`upload-field${options.wide ? ' upload-field-wide' : ''}`} htmlFor={name} key={name}>
      <span>{label}{options.required && <span className="upload-required"> *</span>}</span>
      {options.textarea ? (
        <textarea id={name} name={name} value={values[name]} onChange={setField} rows="3" maxLength="5000"
          placeholder={options.placeholder} aria-invalid={Boolean(errors[name])} />
      ) : options.options ? (
        <select id={name} name={name} value={values[name]} onChange={setField} aria-invalid={Boolean(errors[name])} disabled={metadataLoading}>
          <option value="">{metadataLoading ? 'Loading…' : `Select ${label.toLowerCase()}`}</option>
          {options.options.map((option) => (
            <option value={option.value ?? option._id} key={option.value ?? option._id}>
              {option.label ?? option.name}
            </option>
          ))}
        </select>
      ) : (
        <input id={name} name={name} value={values[name]} onChange={setField} maxLength={options.maxLength}
          placeholder={options.placeholder} aria-invalid={Boolean(errors[name])} />
      )}
      {errors[name] && <small className="upload-field-error">{errors[name]}</small>}
    </label>
  );

  const activeFileUrl = file
    ? previewUrl
    : editing?.fileType === 'application/pdf'
      ? `${api.defaults.baseURL}/resources/${editing._id}/preview`
      : '';
  const currentFileName = file?.name || editing?.fileUrl?.split('/').pop() || '';

  return (
    <main className="upload-page">
      <header className="upload-heading">
        <span className="eyebrow">Knowledge grows when it’s shared</span>
        <h1>Upload Resource</h1>
        <p>Share lecture notes, lab reports, or company placement prep with students across campuses.</p>
      </header>

      <section ref={formElement} className="upload-card glass-card-gradient" aria-label="Upload resource form">
        <form className="upload-form-grid" onSubmit={submit} noValidate>
          <div className="upload-metadata">
            {renderField('title', 'Resource Title', { wide: true, required: true, maxLength: 180, placeholder: 'Enter a descriptive title' })}
            {renderField('description', 'Description', { wide: true, required: true, textarea: true, placeholder: 'Briefly describe the topics and material this resource covers…' })}
            {renderField('college', 'College Name', { required: true, options: colleges })}
            {renderField('department', 'Department', { required: true, placeholder: 'Enter department' })}
            {renderField('subject', 'Subject', { required: true, placeholder: 'Enter subject' })}
            {renderField('category', 'Resource Category', { required: true, options: categories })}
            {renderField('company', 'Company (optional)', { placeholder: 'Enter company name' })}
            {renderField('academicYear', 'Academic Year', {
              required: true,
              options: [1, 2, 3, 4].map((year) => ({ value: year, label: `${year}${year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} Year` }))
            })}
          </div>

          <div className="upload-file-column">
            <div className="upload-state-label">
              <span>{editing ? 'Replace the resource file (optional)' : 'Add your resource file'}</span>
              <span className="upload-format-note">Max 500 KB compressed</span>
            </div>

            {uploadState === 'success' ? (
              <motion.div className="upload-state-card upload-success" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}>
                <span className="upload-success-icon"><Check size={26} /></span>
                <h2>Resource uploaded successfully</h2>
                <p>Your material is now available for students across campuses.</p>
                <div className="upload-success-actions">
                  <Link to="/explore" className="upload-primary-button">View in Explore</Link>
                  <button type="button" className="upload-secondary-button" onClick={resetForm}>Upload another</button>
                </div>
              </motion.div>
            ) : uploadState === 'error' ? (
              <div className="upload-state-card upload-error-card" role="alert">
                <span className="upload-error-icon"><AlertTriangle size={24} /></span>
                <h2>Unable to upload this file</h2>
                <p>{fileError}</p>
                <button type="button" className="upload-secondary-button" onClick={() => {
                  setFileError('');
                  setUploadState(file ? 'selected' : 'empty');
                }}>Try again</button>
              </div>
            ) : uploadState === 'uploading' ? (
              <div className="upload-state-card upload-progress-card" role="status" aria-live="polite">
                <LoaderCircle size={30} className="upload-spinner" />
                <div className="upload-progress-copy">
                  <div className="upload-progress-label"><strong>{editing ? 'Saving resource' : 'Uploading resource'}</strong><span>{progress}%</span></div>
                  <div className="upload-progress-track"><span style={{ width: `${progress}%` }} /></div>
                  <small>{file ? `${formatSize(file.size)} · ${file.name}` : 'Saving metadata…'}</small>
                </div>
              </div>
            ) : file ? (
              <div className="upload-state-card upload-selected-card">
                <div className="upload-file-heading">
                  <span className="upload-file-icon">{file.type === 'application/vnd.ms-powerpoint' || file.type.includes('presentation') ? <Presentation size={23} /> : <FileText size={23} />}</span>
                  <div className="upload-file-name">
                    <strong title={file.name}>{file.name}</strong>
                    <small>{formatSize(file.size)} · {getFileExtension(file.name).slice(1).toUpperCase()} document</small>
                  </div>
                  <button type="button" className="upload-remove-file" aria-label="Remove selected file" onClick={() => {
                    setFile(null);
                    setFileError('');
                    setUploadState(editing ? 'selected' : 'empty');
                    if (fileInput.current) fileInput.current.value = '';
                  }}><X size={18} /></button>
                </div>
                {activeFileUrl ? (
                  <iframe className="upload-pdf-preview" src={activeFileUrl} title={`PDF preview of ${file.name}`} referrerPolicy="no-referrer" />
                ) : (
                  <div className="upload-preview-placeholder">
                    <FileUp size={22} />
                    <span>File ready to publish</span>
                  </div>
                )}
              </div>
            ) : editing ? (
              <div className="upload-state-card upload-selected-card">
                <div className="upload-file-heading">
                  <span className="upload-file-icon"><FileText size={23} /></span>
                  <div className="upload-file-name">
                    <strong title={currentFileName}>{currentFileName}</strong>
                    <small>Current file · choose a new file to replace it</small>
                  </div>
                </div>
                {activeFileUrl ? <iframe className="upload-pdf-preview" src={activeFileUrl} title={`PDF preview of ${currentFileName}`} referrerPolicy="no-referrer" /> : (
                  <div className="upload-preview-placeholder"><FileUp size={22} /><span>Current resource file</span></div>
                )}
              </div>
            ) : (
              <label className="upload-dropzone" htmlFor="resource-file"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]); }}>
                <input ref={fileInput} id="resource-file" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.txt"
                  onChange={(event) => chooseFile(event.target.files[0])} />
                <span className="upload-cloud-icon"><UploadCloud size={29} /></span>
                <strong>Drag and drop your file here or <span>browse</span></strong>
                <small>PDF, PPT/PPTX, DOC/DOCX, TXT · auto-compressed to max 500 KB</small>
                {fileError && <span className="upload-field-error">{fileError}</span>}
              </label>
            )}

            {uploadState !== 'success' && uploadState !== 'error' && (
              <button type="submit" className="upload-primary-button upload-submit-button" disabled={busy || metadataLoading}>
                {busy ? <LoaderCircle size={17} className="upload-spinner" /> : <UploadCloud size={17} />}
                {busy ? 'Please wait…' : editing ? 'Save changes' : 'Upload Resource'}
              </button>
            )}
            {editing && uploadState !== 'success' && (
              <button type="button" className="upload-cancel-edit" onClick={resetForm} disabled={busy}>Cancel editing</button>
            )}
          </div>
        </form>
      </section>

      <section className="my-uploads-card glass-card-gradient">
        <header className="my-uploads-heading">
          <div><span className="eyebrow">Your contributions</span><h2>My Uploads</h2></div>
          <span className="uploads-count">{resources.length} {resources.length === 1 ? 'resource' : 'resources'}</span>
        </header>
        {pageError && <p className="upload-page-error" role="alert">{pageError}</p>}
        {metadataError && <p className="upload-page-error" role="alert">{metadataError}</p>}
        {resourcesLoading ? (
          <div className="uploads-empty-state"><LoaderCircle size={22} className="upload-spinner" /><span>Loading your uploads…</span></div>
        ) : resources.length ? (
          <div className="uploads-table-wrap">
            <table className="uploads-table">
              <thead><tr><th>Title</th><th>Category</th><th>Date</th><th>Downloads</th><th>Actions</th></tr></thead>
              <tbody>
                {resources.map((resource) => (
                  <tr key={resource._id}>
                    <td><a href={resource.fileUrl} target="_blank" rel="noreferrer">{resource.title}</a></td>
                    <td>{resourceCategory(resource)?.name || '—'}</td>
                    <td>{new Date(resource.createdAt).toLocaleDateString(undefined, { month: 'short', day: '2-digit', year: 'numeric' })}</td>
                    <td>{formatCount(resource.downloadCount)}</td>
                    <td>
                      <div className="upload-row-actions">
                        <button type="button" aria-label={`Edit ${resource.title}`} onClick={() => beginEdit(resource)}><Pencil size={16} /></button>
                        <button type="button" aria-label={`Delete ${resource.title}`} onClick={() => setDeleting(resource)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="uploads-empty-state"><FileText size={24} /><strong>No uploads yet</strong><span>Your shared resources will appear here.</span></div>
        )}
      </section>

      <Modal open={Boolean(deleting)} onClose={() => !busy && setDeleting(null)} title="Delete this resource?">
        <p className="upload-delete-copy">“{deleting?.title}” and its stored file will be permanently deleted.</p>
        <div className="upload-delete-actions">
          <button type="button" className="upload-secondary-button" onClick={() => setDeleting(null)} disabled={busy}>Cancel</button>
          <button type="button" className="upload-delete-button" onClick={confirmDelete} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete resource'}
          </button>
        </div>
      </Modal>
    </main>
  );
}
