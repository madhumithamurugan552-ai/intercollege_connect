import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle, Award, Check, Code2, Download, FileText, GraduationCap, ImagePlus, Landmark,
  LogOut, Moon, Pencil, ShieldCheck, Sun, Trash2, Trophy, UserRound
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Modal from '../components/Modal';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { optimizedImageUrl } from '../utils/imageUrl';
import { downloadResourceFile, getApiErrorMessage } from '../utils/resourceFiles';
import { adjustKnownCount, formatCount } from '../utils/realData';

const profileTabs = [
  { id: 'uploads', label: 'My Uploads' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'history', label: 'Recently Viewed' },
  { id: 'settings', label: 'Settings' }
];
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function initials(name = '') {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');
}

function relativeDate(value) {
  if (!value) return '';
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const days = Math.floor(elapsed / 86400000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function ProfileEmpty({ title, description, to = '/explore', action = 'Explore resources' }) {
  return (
    <div className="profile-empty">
      <EmptyState title={title} description={description} />
      <Link to={to}>{action}</Link>
    </div>
  );
}

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const avatarInput = useRef(null);
  const userId = user?.id || user?._id;

  const [profileData, setProfileData] = useState(null);
  const [uploads, setUploads] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [leaders, setLeaders] = useState([]);
  const [activeTab, setActiveTab] = useState('uploads');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [details, setDetails] = useState({
    fullName: '', college: '', university: '', department: '', degree: '', academicYear: ''
  });
  const [profileBusy, setProfileBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [passwordValues, setPasswordValues] = useState({ currentPassword: '', password: '', confirmPassword: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [feedback, setFeedback] = useState({ category: 'feedback', subject: '', message: '' });
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [deleteResource, setDeleteResource] = useState(null);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const [profileResponse, uploadsResponse, bookmarksResponse, historyResponse, leaderboardResponse] = await Promise.all([
        api.get(`/users/${userId}/public`),
        api.get('/resources/mine'),
        api.get('/users/me/bookmarks'),
        api.get('/users/me/history'),
        api.get('/leaderboard')
      ]);
      const nextProfile = profileResponse.data;
      setProfileData(nextProfile);
      setUploads(uploadsResponse.data.resources || []);
      setBookmarks(bookmarksResponse.data.resources || []);
      setHistory(historyResponse.data.history || []);
      setLeaders(leaderboardResponse.data.leaderboard?.byUploads?.slice(0, 5) || []);
      setDetails({
        fullName: nextProfile.user.name || '',
        college: nextProfile.user.college?.name || '',
        university: nextProfile.user.university || nextProfile.user.college?.university || '',
        department: nextProfile.user.department || '',
        degree: nextProfile.user.degree || '',
        academicYear: nextProfile.user.academicYear ? String(nextProfile.user.academicYear) : ''
      });
      setPageError('');
    } catch (requestError) {
      setPageError(requestError.response?.data?.message || 'Your profile could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const profile = profileData?.user;
  const collegeName = profile?.college?.name || '';
  const ranking = profileData?.rank;
  const updateResourceLists = (resourceId, change, removeBookmark = false) => {
    setBookmarks((current) => removeBookmark
      ? current.filter((resource) => String(resource._id) !== String(resourceId))
      : current.map((resource) => String(resource._id) === String(resourceId) ? { ...resource, ...change(resource) } : resource));
    setHistory((current) => current.map((entry) => String(entry.resource?._id) === String(resourceId)
      ? { ...entry, resource: { ...entry.resource, ...change(entry.resource) } }
      : entry));
    setUploads((current) => current.map((resource) => String(resource._id) === String(resourceId)
      ? { ...resource, ...change(resource) }
      : resource));
  };

  const toggleResource = async (resource, kind) => {
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const wasActive = Boolean(resource[field]);
    try {
      await api.request({
        method: wasActive ? 'delete' : 'post',
        url: `/resources/${resource._id}/${kind}`
      });
      const change = (item) => ({
        [field]: !wasActive,
        ...(kind === 'like' ? { likesCount: adjustKnownCount(item.likesCount, wasActive ? -1 : 1) } : {})
      });
      updateResourceLists(resource._id, change, kind === 'bookmark' && wasActive);
      if (kind === 'bookmark' && !wasActive) {
        setBookmarks((current) => [{ ...resource, bookmarkedByMe: true }, ...current.filter(({ _id }) => String(_id) !== String(resource._id))].slice(0, 100));
      }
    } catch (requestError) {
      showToast(requestError.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const handleDownload = async (resource) => {
    setDownloadingId(resource._id);
    try {
      await downloadResourceFile(api, resource);
      updateResourceLists(resource._id, (item) => ({ downloadCount: adjustKnownCount(item.downloadCount, 1) }));
      if (String(resource.uploader?._id) === String(userId)) {
        setProfileData((current) => current && ({ ...current, downloads: current.downloads + 1 }));
      }
      showToast('Your download is ready.');
    } catch (requestError) {
      showToast(await getApiErrorMessage(requestError, 'The resource could not be downloaded.'), 'error');
    } finally {
      setDownloadingId('');
    }
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    try {
      const payload = {
        ...details,
        academicYear: details.academicYear ? Number(details.academicYear) : undefined
      };
      const { data } = await api.put('/users/me', payload);
      updateUser(data.user);
      setProfileData((current) => current && ({
        ...current,
        user: { ...current.user, ...data.user, _id: current.user._id }
      }));
      showToast('Profile details saved.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Profile details could not be saved.', 'error');
    } finally {
      setProfileBusy(false);
    }
  };

  const changeAvatar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!imageTypes.has(file.type)) {
      showToast('Choose a JPG, PNG, WEBP, or GIF image.', 'error');
      return;
    }
    if (!file.size || file.size > 2 * 1024 * 1024) {
      showToast('Avatar images must be no larger than 2 MB.', 'error');
      return;
    }
    const formData = new FormData();
    formData.append('avatar', file, file.name);
    setAvatarBusy(true);
    try {
      const { data } = await api.put('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      updateUser(data.user);
      setProfileData((current) => current && ({
        ...current,
        user: { ...current.user, avatar: data.user.avatar }
      }));
      showToast('Profile photo updated.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Profile photo could not be updated.', 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (passwordValues.password !== passwordValues.confirmPassword) {
      showToast('The new passwords do not match.', 'error');
      return;
    }
    setPasswordBusy(true);
    try {
      await api.put('/users/me/password', {
        currentPassword: passwordValues.currentPassword,
        password: passwordValues.password
      });
      setPasswordValues({ currentPassword: '', password: '', confirmPassword: '' });
      showToast('Password changed successfully.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Password could not be changed.', 'error');
    } finally {
      setPasswordBusy(false);
    }
  };

  const saveTheme = async (nextTheme) => {
    if (nextTheme === theme) return;
    setProfileBusy(true);
    try {
      const { data } = await api.put('/users/me', { theme: nextTheme });
      updateUser(data.user);
      toggleTheme();
      showToast('Theme preference saved.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Theme preference could not be saved.', 'error');
    } finally {
      setProfileBusy(false);
    }
  };

  const submitFeedback = async (event) => {
    event.preventDefault();
    setFeedbackBusy(true);
    try {
      await api.post('/users/me/feedback', feedback);
      setFeedback({ category: 'feedback', subject: '', message: '' });
      showToast('Thanks for helping us improve.');
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Feedback could not be sent.', 'error');
    } finally {
      setFeedbackBusy(false);
    }
  };

  const confirmDeleteResource = async () => {
    if (!deleteResource) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/resources/${deleteResource._id}`);
      setUploads((current) => current.filter(({ _id }) => String(_id) !== String(deleteResource._id)));
      setProfileData((current) => current && ({
        ...current,
        uploads: Math.max(0, current.uploads - 1),
        resourceCount: Math.max(0, current.resourceCount - 1)
      }));
      setDeleteResource(null);
      showToast('Resource deleted.');
      try {
        const { data } = await api.get(`/users/${userId}/public`);
        setProfileData(data);
        updateUser({ badge: data.user.badge });
      } catch (refreshError) {
        showToast(refreshError.response?.data?.message || 'Resource deleted, but profile totals could not be refreshed.', 'error');
      }
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'The resource could not be deleted.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const confirmDeleteAccount = async (event) => {
    event.preventDefault();
    setDeleteBusy(true);
    try {
      await api.delete('/users/me', { data: { password: deletePassword } });
      localStorage.removeItem(`icc-theme:${userId}`);
      localStorage.removeItem('icc-token');
      logout();
      navigate('/', { replace: true });
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'The account could not be deleted.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  if (loading) {
    return <main className="profile-page"><div className="profile-container"><div className="profile-loading" role="status"><span />Loading profile…</div></div></main>;
  }
  if (pageError || !profile) {
    return (
      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-error" role="alert">{pageError || 'Profile could not be loaded.'}<button type="button" onClick={loadProfile}>Try again</button></div>
        </div>
      </main>
    );
  }

  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
    : '—';

  return (
    <main className="profile-page">
      <div className="profile-container">
        <motion.section
          className="profile-header-card"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="profile-identity">
            <div className="profile-avatar-wrap">
              <span className="profile-avatar">
                {profile.avatar ? <img src={optimizedImageUrl(profile.avatar, 256)} alt={`${profile.name}'s profile`} loading="lazy" decoding="async" /> : initials(profile.name) || <UserRound size={30} />}
              </span>
              <button type="button" className="profile-avatar-edit" aria-label="Upload profile photo" disabled={avatarBusy}
                onClick={() => avatarInput.current?.click()}>
                {avatarBusy ? <span className="profile-mini-spinner" /> : <ImagePlus size={16} />}
              </button>
              <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={changeAvatar} />
            </div>
            <div className="profile-identity-copy">
              <div className="profile-name-row">
                <h1>{profile.name}</h1>
                {profile.badge && <span className="profile-badge"><Award size={14} />{profile.badge}</span>}
                <span className="profile-rank"><Trophy size={13} />{ranking ? `Rank #${ranking} Global` : 'Not ranked yet'}</span>
              </div>
              <div className="profile-meta">
                {collegeName && <span><Landmark size={15} />{collegeName}</span>}
                {profile.department && <span><Code2 size={15} />{profile.department}</span>}
                {profile.academicYear && <span><GraduationCap size={15} />Year {profile.academicYear}</span>}
              </div>
            </div>
          </div>
          <div className="profile-stats">
            <div><strong>{formatCount(profileData.uploads)}</strong><span>Uploads</span></div>
            <div><strong>{formatCount(profileData.downloads)}</strong><span>Downloads</span></div>
            <div><strong>{formatCount(profileData.likes)}</strong><span>Likes</span></div>
          </div>
        </motion.section>

        <div className="profile-layout">
          <section className="profile-main-column">
            <div className="profile-tabs" role="tablist" aria-label="Profile sections">
              {profileTabs.map((tab) => (
                <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id}
                  className={activeTab === tab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)}>
                  {tab.label}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                className="profile-tab-content"
                key={activeTab}
                role="tabpanel"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                {activeTab === 'uploads' && (
                  uploads.length ? (
                    <div className="profile-uploads-table-wrap">
                      <table className="profile-uploads-table">
                        <thead><tr><th>Resource</th><th>Category</th><th>Date</th><th>Downloads</th><th>Actions</th></tr></thead>
                        <tbody>
                          {uploads.map((resource) => (
                            <tr key={resource._id}>
                              <td><Link to={`/resources/${resource._id}`}>{resource.title}</Link></td>
                              <td>{resource.category?.name || '—'}</td>
                              <td>{relativeDate(resource.createdAt)}</td>
                              <td>{formatCount(resource.downloadCount)}</td>
                              <td>
                                <div className="profile-row-actions">
                                  <button type="button" aria-label={`Edit ${resource.title}`} onClick={() => navigate(`/upload?edit=${resource._id}`)}><Pencil size={15} />Edit</button>
                                  <button type="button" aria-label={`Delete ${resource.title}`} onClick={() => setDeleteResource(resource)}><Trash2 size={15} />Delete</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <ProfileEmpty title="No uploads yet" description="Share a useful resource and help students across campuses." to="/upload" action="Upload a resource" />
                )}
                {activeTab === 'bookmarks' && (
                  bookmarks.length
                    ? <div className="profile-resource-grid">{bookmarks.map((resource) => <ResourceCard key={resource._id} resource={resource} onToggle={toggleResource} onDownload={handleDownload} downloading={downloadingId === resource._id} />)}</div>
                    : <ProfileEmpty title="No bookmarks yet" description="Save resources you want to return to later." />
                )}
                {activeTab === 'history' && (
                  history.length
                    ? <div className="profile-history-grid">
                      {history.map(({ resource, viewedAt }) => (
                        <article className="profile-history-card" key={`${resource._id}-${viewedAt}`}>
                          <span className="profile-history-meta"><FileText size={14} />{resource.category?.name || 'Resource'}<time>{relativeDate(viewedAt)}</time></span>
                          <h2><Link to={`/resources/${resource._id}`}>{resource.title}</Link></h2>
                          <p>{[resource.college?.name, resource.department, resource.subject].filter(Boolean).join(' · ')}</p>
                          <Link className="profile-open-link" to={`/resources/${resource._id}`}>Open resource <Download size={14} /></Link>
                        </article>
                      ))}
                    </div>
                    : <ProfileEmpty title="No recent views" description="Resources you open will be kept here for quick access." />
                )}
                {activeTab === 'settings' && (
                  <div className="profile-settings-stack">
                    <form className="profile-panel profile-details-form" onSubmit={saveDetails}>
                      <h2>Profile Details</h2>
                      <div className="profile-form-grid">
                        {[
                          ['fullName', 'Full Name', 'text'],
                          ['college', 'College', 'text'],
                          ['university', 'University', 'text'],
                          ['department', 'Department', 'text'],
                          ['degree', 'Degree', 'text']
                        ].map(([name, label, type]) => (
                          <label className="profile-field" key={name}>
                            <span>{label}</span>
                            <input type={type} name={name} value={details[name]} maxLength={name === 'fullName' ? 100 : 150}
                              onChange={(event) => setDetails((current) => ({ ...current, [name]: event.target.value }))} required />
                          </label>
                        ))}
                        <label className="profile-field">
                          <span>Academic Year</span>
                          <select name="academicYear" value={details.academicYear}
                            onChange={(event) => setDetails((current) => ({ ...current, academicYear: event.target.value }))} required>
                            <option value="">Select year</option>
                            {Array.from({ length: 10 }, (_, index) => index + 1).map((year) => <option value={year} key={year}>Year {year}</option>)}
                          </select>
                        </label>
                      </div>
                      <button className="profile-primary-button" type="submit" disabled={profileBusy}><Check size={16} />{profileBusy ? 'Saving…' : 'Save Changes'}</button>
                    </form>

                    <form className="profile-panel" onSubmit={savePassword}>
                      <h2>Change Password</h2>
                      <div className="profile-form-grid profile-password-grid">
                        {[
                          ['currentPassword', 'Current password'],
                          ['password', 'New password'],
                          ['confirmPassword', 'Confirm new password']
                        ].map(([name, label]) => (
                          <label className="profile-field" key={name}>
                            <span>{label}</span>
                            <input type="password" autoComplete="new-password" value={passwordValues[name]}
                              onChange={(event) => setPasswordValues((current) => ({ ...current, [name]: event.target.value }))} required />
                          </label>
                        ))}
                      </div>
                      <p className="profile-hint">Use at least 8 characters, including upper and lowercase letters, a number, and a symbol.</p>
                      <button className="profile-secondary-button" type="submit" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update Password'}</button>
                    </form>

                    <section className="profile-panel profile-theme-panel">
                      <div><h2>Appearance Theme</h2><p>Choose the theme for your account.</p></div>
                      <div className="profile-theme-switch" role="group" aria-label="Appearance theme">
                        <button type="button" className={theme === 'light' ? 'is-active' : ''} onClick={() => saveTheme('light')} disabled={profileBusy}><Sun size={15} />Light</button>
                        <button type="button" className={theme === 'dark' ? 'is-active' : ''} onClick={() => saveTheme('dark')} disabled={profileBusy}><Moon size={15} />Dark</button>
                      </div>
                    </section>

                    <form className="profile-panel profile-feedback-form" onSubmit={submitFeedback}>
                      <h2>Support / Feedback</h2>
                      <p>Send a support request, report a bug, or share an idea with the team.</p>
                      <div className="profile-form-grid">
                        <label className="profile-field">
                          <span>Type</span>
                          <select value={feedback.category} onChange={(event) => setFeedback((current) => ({ ...current, category: event.target.value }))}>
                            <option value="feedback">Feedback</option>
                            <option value="support">Support</option>
                            <option value="bug">Report a bug</option>
                          </select>
                        </label>
                        <label className="profile-field">
                          <span>Subject</span>
                          <input value={feedback.subject} onChange={(event) => setFeedback((current) => ({ ...current, subject: event.target.value }))} maxLength={150} required />
                        </label>
                        <label className="profile-field profile-field-wide">
                          <span>Message</span>
                          <textarea value={feedback.message} onChange={(event) => setFeedback((current) => ({ ...current, message: event.target.value }))} maxLength={5000} rows={4} required />
                        </label>
                      </div>
                      <button className="profile-secondary-button" type="submit" disabled={feedbackBusy}>{feedbackBusy ? 'Sending…' : 'Send message'}</button>
                    </form>

                    <section className="profile-panel profile-account-actions">
                      <div className="profile-legal-links">
                        <Link to="/privacy"><ShieldCheck size={15} />Privacy Policy</Link>
                        <Link to="/terms"><FileText size={15} />Terms</Link>
                      </div>
                      <div className="profile-account-buttons">
                        <button type="button" onClick={() => { logout(); navigate('/', { replace: true }); }}><LogOut size={15} />Logout</button>
                        <button type="button" className="profile-danger-outline" onClick={() => setDeleteAccountOpen(true)}><AlertTriangle size={15} />Delete Account</button>
                      </div>
                    </section>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </section>

          <aside className="profile-sidebar">
            <section className="profile-panel profile-personal-details">
              <header><h2>Personal Profile Details</h2><button type="button" onClick={() => setActiveTab('settings')}><Pencil size={14} />Edit</button></header>
              <dl>
                <div><dt>Email</dt><dd>{user?.email || '—'}</dd></div>
                <div><dt>University</dt><dd>{profile.university || profile.college?.university || '—'}</dd></div>
                <div><dt>Degree</dt><dd>{profile.degree || '—'}</dd></div>
                <div><dt>Academic Year</dt><dd>{profile.academicYear ? `Year ${profile.academicYear}` : '—'}</dd></div>
                <div><dt>Member Since</dt><dd>{memberSince}</dd></div>
              </dl>
            </section>

            <section className="profile-panel profile-leaderboard">
              <header><h2>Contributor Leaderboard</h2><Trophy size={18} /></header>
              {leaders.length
                ? <ol>
                  {leaders.map((entry, index) => (
                    <li key={entry.user._id} className={String(entry.user._id) === String(userId) ? 'is-current-user' : ''}>
                      <span className="profile-leader-rank">#{index + 1}</span>
                      <Link className="profile-leader-avatar" to={`/users/${entry.user._id}`}>
                        {entry.user.avatar ? <img src={optimizedImageUrl(entry.user.avatar, 80)} alt="" loading="lazy" decoding="async" /> : initials(entry.user.name) || <UserRound size={15} />}
                      </Link>
                      <div className="profile-leader-copy">
                        <Link to={`/users/${entry.user._id}`}>{entry.user.name}{String(entry.user._id) === String(userId) ? ' (You)' : ''}</Link>
                        {entry.user.college?.name && <span>{entry.user.college.name}</span>}
                      </div>
                      <span className="profile-leader-total">{entry.uploads} uploads</span>
                    </li>
                  ))}
                </ol>
                : <ProfileEmpty title="No contributors yet" description="Shared resources will build the leaderboard." />}
              <p>Ranked by active resource uploads.</p>
            </section>
          </aside>
        </div>
      </div>

      <Modal open={Boolean(deleteResource)} onClose={() => !deleteBusy && setDeleteResource(null)} title="Delete this resource?">
        <p className="profile-modal-copy">“{deleteResource?.title}” and its stored file will be permanently deleted.</p>
        <div className="profile-modal-actions">
          <button type="button" className="profile-secondary-button" onClick={() => setDeleteResource(null)} disabled={deleteBusy}>Cancel</button>
          <button type="button" className="profile-danger-button" onClick={confirmDeleteResource} disabled={deleteBusy}>{deleteBusy ? 'Deleting…' : 'Delete resource'}</button>
        </div>
      </Modal>

      <Modal open={deleteAccountOpen} onClose={() => !deleteBusy && setDeleteAccountOpen(false)} title="Delete your account?">
        <form className="profile-delete-form" onSubmit={confirmDeleteAccount}>
          <p className="profile-modal-copy">This permanently removes your account, uploads and stored files, bookmarks, comments, and activity history.</p>
          <label className="profile-field">
            <span>Confirm with your password</span>
            <input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required />
          </label>
          <div className="profile-modal-actions">
            <button type="button" className="profile-secondary-button" onClick={() => { setDeleteAccountOpen(false); setDeletePassword(''); }} disabled={deleteBusy}>Cancel</button>
            <button type="submit" className="profile-danger-button" disabled={deleteBusy}>{deleteBusy ? 'Deleting…' : 'Delete account'}</button>
          </div>
        </form>
      </Modal>
    </main>
  );
}
