import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Download, FileText, Flag, Heart, MessageCircle, Star, Trash2, UserRound } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { downloadResourceFile, getApiErrorMessage, getResourceFilename, resourceFileExtensions } from '../utils/resourceFiles';
import { optimizedImageUrl } from '../utils/imageUrl';
import { adjustKnownCount, formatCount, formatRating } from '../utils/realData';

const reportReasons = [
  ['copyright', 'Copyright violation'],
  ['inappropriate', 'Inappropriate content'],
  ['spam', 'Spam or misleading'],
  ['incorrect', 'Incorrect or low-quality information'],
  ['other', 'Other']
];

function formatFileSize(bytes) {
  if (!bytes) return 'File size unavailable';
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function personId(person) {
  return person?._id || person?.id;
}

export default function ResourceDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [resource, setResource] = useState(null);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [pageError, setPageError] = useState('');
  const [commentsError, setCommentsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [ratingHover, setRatingHover] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/resources/${id}`).then(({ data }) => {
      if (active) {
        setResource(data.resource);
        setPageError('');
      }
    }).catch((error) => {
      if (active) setPageError(error.response?.data?.message || 'This resource could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    setCommentsLoading(true);
    api.get(`/resources/${id}/comments`).then(({ data }) => {
      if (active) {
        setComments(data.comments || []);
        setCommentsError('');
      }
    }).catch((error) => {
      if (active) setCommentsError(error.response?.data?.message || 'Comments could not be loaded.');
    }).finally(() => {
      if (active) setCommentsLoading(false);
    });
    return () => { active = false; };
  }, [id]);

  const contributorId = personId(resource?.uploader);
  const isOwner = user && contributorId && String(user.id || user._id) === String(contributorId);
  const fileLabel = resourceFileExtensions[resource?.fileType] || 'FILE';
  const previewUrl = useMemo(() => `${api.defaults.baseURL}/resources/${id}/preview`, [id]);

  const promptLogin = (message) => {
    showToast(message, 'error');
    navigate('/login', { state: { from: location } });
  };

  const download = async () => {
    if (!user) {
      promptLogin('Sign in to download this resource.');
      return;
    }
    setBusy('download');
    try {
      await downloadResourceFile(api, resource);
      setResource((current) => ({ ...current, downloadCount: adjustKnownCount(current.downloadCount, 1) }));
      showToast('Your download is ready.');
    } catch (error) {
      showToast(await getApiErrorMessage(error, 'The resource could not be downloaded.'), 'error');
    } finally {
      setBusy('');
    }
  };

  const toggle = async (kind) => {
    if (!user) {
      promptLogin(`Sign in to ${kind === 'like' ? 'like' : 'bookmark'} resources.`);
      return;
    }
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const wasActive = Boolean(resource[field]);
    setResource((current) => ({
      ...current,
      [field]: !wasActive,
      ...(kind === 'like' ? { likesCount: adjustKnownCount(current.likesCount, wasActive ? -1 : 1) } : {})
    }));
    try {
      await api.request({ method: wasActive ? 'delete' : 'post', url: `/resources/${id}/${kind}` });
    } catch (error) {
      setResource((current) => ({
        ...current,
        [field]: wasActive,
        ...(kind === 'like' ? { likesCount: resource.likesCount } : {})
      }));
      showToast(error.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const rate = async (value) => {
    if (!user) {
      promptLogin('Sign in to rate this resource.');
      return;
    }
    const previousRating = resource.userRating;
    setResource((current) => ({ ...current, userRating: value }));
    setBusy('rating');
    try {
      const { data } = await api.post(`/resources/${id}/rating`, { value });
      setResource((current) => ({ ...current, userRating: data.rating, avgRating: data.avgRating }));
      showToast('Your rating has been saved.');
    } catch (error) {
      setResource((current) => ({ ...current, userRating: previousRating }));
      showToast(error.response?.data?.message || 'Your rating could not be saved.', 'error');
    } finally {
      setBusy('');
    }
  };

  const addComment = async (event) => {
    event.preventDefault();
    if (!user) {
      promptLogin('Sign in to join the conversation.');
      return;
    }
    const body = commentText.trim();
    if (!body) return;
    setBusy('comment');
    try {
      const { data } = await api.post(`/resources/${id}/comments`, { body });
      setComments((current) => [data.comment, ...current]);
      setCommentText('');
      showToast('Comment added.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Your comment could not be added.', 'error');
    } finally {
      setBusy('');
    }
  };

  const removeComment = async (comment) => {
    try {
      await api.delete(`/resources/comments/${comment._id}`);
      setComments((current) => current.filter(({ _id }) => _id !== comment._id));
      showToast('Comment deleted.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Comment could not be deleted.', 'error');
    }
  };

  const submitReport = async (event) => {
    event.preventDefault();
    if (!user) {
      promptLogin('Sign in to report a resource.');
      return;
    }
    if (!reportReason) return;
    setReporting(true);
    try {
      await api.post(`/resources/${id}/report`, { reason: reportReason, details: reportDetails.trim() });
      setReportOpen(false);
      setReportReason('');
      setReportDetails('');
      showToast('Thank you. Your report has been submitted.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Your report could not be submitted.', 'error');
    } finally {
      setReporting(false);
    }
  };

  if (loading) {
    return <main className="resource-detail-page"><div className="resource-detail-shell"><div className="explore-skeleton" /></div></main>;
  }
  if (pageError || !resource) {
    return (
      <main className="resource-detail-page">
        <div className="resource-detail-shell">
          <Link className="resource-back-link" to="/explore"><ArrowLeft size={16} /> Back to Explore</Link>
          <div className="explore-error-card" role="alert">{pageError || 'Resource not found.'}</div>
        </div>
      </main>
    );
  }

  const inlinePreview = ['application/pdf', 'text/plain'].includes(resource.fileType);

  return (
    <main className="resource-detail-page">
      <div className="resource-detail-shell">
        <Link className="resource-back-link" to="/explore"><ArrowLeft size={16} /> Back to Explore</Link>
        <section className="resource-detail-header">
          <div>
            <div className="explore-card-tags">
              <span className="explore-category-tag">{resource.category?.name || 'Resource'}</span>
              <span className="explore-file-tag">{fileLabel}</span>
            </div>
            <h1>{resource.title}</h1>
            <p className="resource-detail-summary">{resource.description}</p>
            <div className="resource-detail-context">
              {[resource.college?.name, resource.department, resource.subject, resource.academicYear && `Year ${resource.academicYear}`].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="resource-detail-header-actions">
            <button type="button" className={`explore-icon-button${resource.likedByMe ? ' is-active' : ''}`} onClick={() => toggle('like')} aria-label="Like resource" aria-pressed={Boolean(resource.likedByMe)}>
              <Heart size={18} fill={resource.likedByMe ? 'currentColor' : 'none'} /> <span>{formatCount(resource.likesCount)}</span>
            </button>
            <button type="button" className={`explore-icon-button${resource.bookmarkedByMe ? ' is-active' : ''}`} onClick={() => toggle('bookmark')} aria-label="Bookmark resource" aria-pressed={Boolean(resource.bookmarkedByMe)}>
              <Bookmark size={17} fill={resource.bookmarkedByMe ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="explore-report-button" onClick={() => setReportOpen(true)}><Flag size={16} /> Report</button>
          </div>
        </section>

        <div className="resource-detail-columns">
          <section className="resource-preview-panel">
            <div className="resource-preview-heading">
              <h2><FileText size={18} /> {inlinePreview ? 'Preview' : 'File details'}</h2>
              <span>{fileLabel}</span>
            </div>
            {inlinePreview ? (
              <iframe
                className="resource-preview-frame"
                title={`Preview: ${resource.title}`}
                src={previewUrl}
                sandbox={resource.fileType === 'application/pdf' ? undefined : 'allow-same-origin'}
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="resource-file-prompt">
                <span className="resource-file-icon"><FileText size={31} /></span>
                <h3>{resource.title}</h3>
                <p>{fileLabel} document · {formatFileSize(resource.fileSize)}</p>
                <p>This file type can’t be previewed inline. Download it to view the full resource.</p>
                <button className="explore-download-button" type="button" disabled={busy === 'download'} onClick={download}>
                  <Download size={16} />{busy === 'download' ? 'Downloading…' : 'Download file'}
                </button>
              </div>
            )}
            <div className="resource-preview-meta">
              <span>{formatFileSize(resource.fileSize)}</span>
              <span><Download size={14} /> {formatCount(resource.downloadCount)} downloads</span>
              {!inlinePreview && <button type="button" onClick={download} disabled={busy === 'download'}>Download {getResourceFilename(resource)}</button>}
            </div>
          </section>

          <aside className="resource-detail-sidebar">
            <section className="resource-contributor-panel">
              <h2>Contributor</h2>
              {contributorId ? <Link className="resource-profile-link" to={`/users/${contributorId}`}>
                <span className="resource-profile-avatar">
                  {resource.uploader?.avatar
                    ? <img src={optimizedImageUrl(resource.uploader.avatar, 96)} alt="" loading="lazy" decoding="async" />
                    : resource.uploader?.name?.trim()?.slice(0, 1).toUpperCase() || <UserRound size={18} />}
                </span>
                <span>
                  {resource.uploader?.name && <strong>{resource.uploader.name}</strong>}
                  {(resource.uploader?.college?.name || resource.college?.name) && <small>{resource.uploader?.college?.name || resource.college?.name}</small>}
                </span>
              </Link> : <p>Contributor details unavailable.</p>}
              <div className="resource-stat-row">
                <span><Download size={15} /> {formatCount(resource.downloadCount)} downloads</span>
                <span><Star size={15} /> {formatRating(resource.avgRating)} rating</span>
              </div>
              <button className="explore-download-button resource-detail-download" type="button" disabled={busy === 'download'} onClick={download}>
                <Download size={16} />{busy === 'download' ? 'Downloading…' : 'Download resource'}
              </button>
            </section>

            <section className="resource-rating-panel">
              <h2>Rate this resource</h2>
              <p>Share your feedback with other students.</p>
              <div className="resource-stars" onMouseLeave={() => setRatingHover(0)} aria-label="Rate from one to five stars">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    type="button"
                    key={value}
                    disabled={busy === 'rating'}
                    aria-label={`${value} star${value === 1 ? '' : 's'}`}
                    onMouseEnter={() => setRatingHover(value)}
                    onFocus={() => setRatingHover(value)}
                    onClick={() => rate(value)}
                  ><Star size={22} fill={(ratingHover || resource.userRating || 0) >= value ? 'currentColor' : 'none'} /></button>
                ))}
              </div>
              <span className="resource-rating-caption">
                {resource.userRating ? `Your rating: ${resource.userRating} / 5` : `${formatRating(resource.avgRating)} average`}
              </span>
            </section>
          </aside>
        </div>

        <section className="resource-comments-panel">
          <div className="resource-comments-heading">
            <h2><MessageCircle size={18} /> Comments <span>{comments.length}</span></h2>
          </div>
          <form className="resource-comment-form" onSubmit={addComment}>
            <textarea
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              maxLength={2000}
              placeholder={user ? 'Share a helpful note or ask a question…' : 'Sign in to join the discussion'}
              aria-label="Write a comment"
            />
            <button className="explore-download-button" type="submit" disabled={busy === 'comment' || !commentText.trim()}>
              {busy === 'comment' ? 'Posting…' : 'Add comment'}
            </button>
          </form>
          {commentsError && <p className="explore-inline-error" role="alert">{commentsError}</p>}
          {commentsLoading ? (
            <div className="explore-skeleton resource-comments-skeleton" aria-label="Loading comments" />
          ) : comments.length ? (
            <div className="resource-comment-list">
              {comments.map((comment) => {
                const commentUserId = personId(comment.user);
                const canDelete = user && (String(user.id || user._id) === String(commentUserId) || user.role === 'admin');
                return (
                  <article className="resource-comment" key={comment._id}>
                    <span className="resource-comment-avatar">
                      {comment.user?.avatar
                        ? <img src={optimizedImageUrl(comment.user.avatar, 64)} alt="" loading="lazy" decoding="async" />
                        : comment.user?.name?.trim()?.slice(0, 1).toUpperCase() || <UserRound size={15} />}
                    </span>
                    <div className="resource-comment-body">
                      <div className="resource-comment-meta">
                        {comment.user?.name && <strong>{comment.user.name}</strong>}
                        <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time>
                        {canDelete && <button type="button" onClick={() => removeComment(comment)} aria-label="Delete comment"><Trash2 size={15} /></button>}
                      </div>
                      <p>{comment.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState title="No comments yet" description="Start a conversation about this resource." />
          )}
        </section>
      </div>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report this resource">
        <form className="resource-report-form" onSubmit={submitReport}>
          <p>Tell us what’s wrong. Reports are reviewed by the InterCollege Connect team.</p>
          <label className="explore-field">
            <span>Reason</span>
            <select value={reportReason} onChange={(event) => setReportReason(event.target.value)} required>
              <option value="">Choose a reason</option>
              {reportReasons.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label className="explore-field">
            <span>Additional details <small>(optional)</small></span>
            <textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} rows={4} placeholder="Add context that will help us review your report." />
          </label>
          <button className="explore-download-button" type="submit" disabled={reporting || !reportReason}>
            {reporting ? 'Submitting…' : 'Submit report'}
          </button>
        </form>
      </Modal>
    </main>
  );
}
