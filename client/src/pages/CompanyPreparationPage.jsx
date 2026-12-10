import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, BookOpen, Building2, Pencil, Plus, Trash2, UploadCloud, X
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import Modal from '../components/Modal';
import ResourceCard from '../components/ResourceCard';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import api from '../services/api';
import { downloadResourceFile, getApiErrorMessage } from '../utils/resourceFiles';
import { optimizedImageUrl } from '../utils/imageUrl';
import { adjustKnownCount, formatCount } from '../utils/realData';

const tabs = [
  { id: 'aptitudePreparation', label: 'Aptitude Preparation', categories: ['Aptitude'], kind: 'resources' },
  { id: 'codingQuestions', label: 'Coding Questions', categories: ['Coding', 'Coding Practice'], kind: 'resources' },
  { id: 'technicalInterviewQuestions', label: 'Technical Interview Questions', categories: ['Technical Interview', 'Interview Questions'], kind: 'resources' },
  { id: 'hrInterviewQuestions', label: 'HR Interview Questions', categories: ['HR Interview'], kind: 'resources' },
  { id: 'interviewExperiences', label: 'Interview Experiences', kind: 'experiences' },
  { id: 'trainingMaterials', label: 'Training Materials', categories: ['Company Papers', 'Resume & Career'], kind: 'resources' },
  { id: 'selectionProcess', label: 'Selection Process', kind: 'selection' }
];

const emptyRound = { title: '', details: '' };
const newExperience = (college) => ({
  college: college || '',
  year: String(new Date().getFullYear()),
  role: '',
  rounds: [{ ...emptyRound }],
  summary: '',
  tips: ''
});

function getCollegeId(college) {
  return typeof college === 'object' ? college?._id || '' : college || '';
}

function CompanyMark({ company }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="company-detail-logo">
      {company.logo && !failed
        ? <img src={optimizedImageUrl(company.logo, 320)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
        : company.name === 'Others'
          ? <Building2 size={27} />
          : company.name.slice(0, 3).toUpperCase()}
    </span>
  );
}

export default function CompanyPreparationPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [company, setCompany] = useState(null);
  const [sectionCounts, setSectionCounts] = useState({});
  const [resources, setResources] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [loading, setLoading] = useState(true);
  const [panelLoading, setPanelLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [panelError, setPanelError] = useState('');
  const [retry, setRetry] = useState(0);
  const [downloadingId, setDownloadingId] = useState('');
  const [shareChoiceOpen, setShareChoiceOpen] = useState(false);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [experienceForm, setExperienceForm] = useState(newExperience(''));
  const [experienceBusy, setExperienceBusy] = useState(false);
  const [selectionEditorOpen, setSelectionEditorOpen] = useState(false);
  const [selectionForm, setSelectionForm] = useState([]);
  const [selectionBusy, setSelectionBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/companies/${slug}`).then(({ data }) => {
      if (!active) return;
      setCompany(data.company);
      setSectionCounts(data.sectionCounts || {});
      setPageError('');
    }).catch((error) => {
      if (active) setPageError(error.response?.data?.message || 'Company preparation could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    let active = true;
    api.get('/colleges?limit=100').then(({ data }) => {
      if (!active) return;
      const availableColleges = data.colleges || [];
      const currentCollege = typeof user?.college === 'object' ? user.college : null;
      if (currentCollege?._id && !availableColleges.some(({ _id }) => _id === currentCollege._id)) {
        availableColleges.unshift(currentCollege);
      }
      setColleges(availableColleges);
    }).catch((error) => {
      if (active) showToast(error.response?.data?.message || 'College options could not be loaded.', 'error');
    });
    return () => { active = false; };
  }, [showToast, user?.college]);

  const currentTab = useMemo(() => tabs.find((tab) => tab.id === activeTab) || tabs[0], [activeTab]);

  useEffect(() => {
    if (!company || currentTab.kind === 'selection') return undefined;
    let active = true;
    setPanelLoading(true);
    setPanelError('');
    const request = currentTab.kind === 'experiences'
      ? api.get(`/companies/${slug}/experiences?limit=50`)
      : api.get('/resources', {
        params: {
          company: company._id,
          category: currentTab.categories.join(','),
          type: 'placement',
          sort: 'newest',
          limit: 50
        }
      });
    request.then(({ data }) => {
      if (!active) return;
      if (currentTab.kind === 'experiences') setExperiences(data.experiences || []);
      else setResources(data.resources || []);
    }).catch((error) => {
      if (active) setPanelError(error.response?.data?.message || 'This section could not be loaded.');
    }).finally(() => {
      if (active) setPanelLoading(false);
    });
    return () => { active = false; };
  }, [company, currentTab, retry, slug]);

  const promptLogin = (message) => {
    showToast(message, 'error');
    navigate('/login', { state: { from: location } });
  };

  const toggleResource = async (resource, kind) => {
    if (!user) {
      promptLogin(`Sign in to ${kind === 'like' ? 'like' : 'bookmark'} resources.`);
      return;
    }
    const field = kind === 'like' ? 'likedByMe' : 'bookmarkedByMe';
    const wasActive = Boolean(resource[field]);
    setResources((current) => current.map((item) => item._id === resource._id
      ? {
        ...item,
        [field]: !wasActive,
        ...(kind === 'like' ? { likesCount: adjustKnownCount(item.likesCount, wasActive ? -1 : 1) } : {})
      }
      : item));
    try {
      await api.request({
        method: wasActive ? 'delete' : 'post',
        url: `/resources/${resource._id}/${kind}`
      });
    } catch (error) {
      setResources((current) => current.map((item) => item._id === resource._id
        ? { ...item, [field]: wasActive, ...(kind === 'like' ? { likesCount: resource.likesCount } : {}) }
        : item));
      showToast(error.response?.data?.message || `Could not update ${kind}.`, 'error');
    }
  };

  const handleDownload = async (resource) => {
    if (!user) {
      promptLogin('Sign in to download this resource.');
      return;
    }
    setDownloadingId(resource._id);
    try {
      await downloadResourceFile(api, resource);
      setResources((current) => current.map((item) => item._id === resource._id
        ? { ...item, downloadCount: adjustKnownCount(item.downloadCount, 1) }
        : item));
      showToast('Your download is ready.');
    } catch (error) {
      showToast(await getApiErrorMessage(error, 'The resource could not be downloaded.'), 'error');
    } finally {
      setDownloadingId('');
    }
  };

  const openExperienceForm = () => {
    if (!user) {
      promptLogin('Sign in to share an interview experience.');
      return;
    }
    setExperienceForm(newExperience(getCollegeId(user.college)));
    setShareChoiceOpen(false);
    setExperienceOpen(true);
  };

  const uploadCompanyMaterial = () => {
    if (!user) {
      promptLogin('Sign in to upload preparation material.');
      return;
    }
    navigate(`/upload?company=${encodeURIComponent(company.name)}`);
  };

  const updateExperienceField = (event) => {
    const { name, value } = event.target;
    setExperienceForm((current) => ({ ...current, [name]: value }));
  };

  const updateExperienceRound = (index, field, value) => {
    setExperienceForm((current) => ({
      ...current,
      rounds: current.rounds.map((round, roundIndex) => roundIndex === index
        ? { ...round, [field]: value }
        : round)
    }));
  };

  const submitExperience = async (event) => {
    event.preventDefault();
    setExperienceBusy(true);
    try {
      const payload = {
        ...experienceForm,
        year: Number(experienceForm.year),
        rounds: experienceForm.rounds.map(({ title, details }) => ({ title: title.trim(), details: details.trim() }))
      };
      const { data } = await api.post(`/companies/${slug}/experiences`, payload);
      setExperiences((current) => [data.experience, ...current]);
      setSectionCounts((current) => ({
        ...current,
        interviewExperiences: (current.interviewExperiences || 0) + 1
      }));
      setActiveTab('interviewExperiences');
      setExperienceOpen(false);
      showToast('Your interview experience has been shared.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Your interview experience could not be submitted.', 'error');
    } finally {
      setExperienceBusy(false);
    }
  };

  const deleteExperience = async (experience) => {
    try {
      await api.delete(`/companies/${slug}/experiences/${experience._id}`);
      setExperiences((current) => current.filter(({ _id }) => _id !== experience._id));
      setSectionCounts((current) => ({
        ...current,
        interviewExperiences: Math.max(0, (current.interviewExperiences || 0) - 1)
      }));
      showToast('Interview experience deleted.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Interview experience could not be deleted.', 'error');
    }
  };

  const openSelectionEditor = () => {
    setSelectionForm((company.selectionProcess || []).map(({ title, details }) => ({ title, details })));
    setSelectionEditorOpen(true);
  };

  const updateSelectionRound = (index, field, value) => {
    setSelectionForm((current) => current.map((round, roundIndex) => roundIndex === index
      ? { ...round, [field]: value }
      : round));
  };

  const saveSelectionProcess = async (event) => {
    event.preventDefault();
    setSelectionBusy(true);
    try {
      const { data } = await api.put(`/companies/${slug}/selection-process`, {
        selectionProcess: selectionForm.map(({ title, details }) => ({ title: title.trim(), details: details.trim() }))
      });
      setCompany(data.company);
      setSectionCounts((current) => ({ ...current, selectionProcess: data.company.selectionProcess.length }));
      setSelectionEditorOpen(false);
      showToast('Selection process updated.');
    } catch (error) {
      showToast(error.response?.data?.message || 'Selection process could not be updated.', 'error');
    } finally {
      setSelectionBusy(false);
    }
  };

  if (loading) {
    return <main className="placement-detail-page"><Loader label="Loading company preparation" /></main>;
  }
  if (pageError || !company) {
    return (
      <main className="placement-detail-page">
        <div className="placement-detail-container">
          <Link className="resource-back-link" to="/placements"><ArrowLeft size={16} /> Back to Placement Hub</Link>
          <div className="explore-error-card" role="alert">{pageError || 'Company not found.'}</div>
        </div>
      </main>
    );
  }

  const authorId = (author) => author?._id || author?.id;

  return (
    <main className="placement-detail-page">
      <div className="placement-detail-container">
        <Link className="resource-back-link" to="/placements"><ArrowLeft size={16} /> Back to Placement Preparation Hub</Link>
        <section className="company-detail-header">
          <div className="company-detail-identity">
            <CompanyMark company={company} />
            <div>
              <h1>{company.name === 'Others' ? 'Other Companies' : company.name}</h1>
              <p>{formatCount(sectionCounts.resourceCount)} preparation resources · Student-contributed guides and experiences</p>
              {company.description && <p className="company-detail-description">{company.description}</p>}
            </div>
          </div>
          <button className="placement-primary-button company-share-button" type="button" onClick={() => setShareChoiceOpen(true)}>
            <UploadCloud size={17} /> Share Your Experience / Upload Material
          </button>
        </section>

        <div className="company-tabs" role="tablist" aria-label={`${company.name} preparation sections`}>
          {tabs.map((tab) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={activeTab === tab.id ? 'is-selected' : ''}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              <span>{formatCount(sectionCounts[tab.id])}</span>
            </button>
          ))}
        </div>

        {panelError ? (
          <div className="explore-error-card company-panel-error" role="alert">
            <p>{panelError}</p>
            <button type="button" onClick={() => setRetry((current) => current + 1)}>Try again</button>
          </div>
        ) : panelLoading ? (
          <Loader label={`Loading ${currentTab.label.toLowerCase()}`} />
        ) : currentTab.kind === 'selection' ? (
          <section className="selection-panel">
            <div className="selection-panel-heading">
              <div>
                <span className="explore-eyebrow"><BookOpen size={15} /> Hiring journey</span>
                <h2>Selection Process Timeline</h2>
              </div>
              {user?.role === 'admin' && (
                <button className="selection-edit-button" type="button" onClick={openSelectionEditor}>
                  <Pencil size={15} /> Edit process
                </button>
              )}
            </div>
            {company.selectionProcess?.length ? (
              <ol className="selection-timeline">
                {company.selectionProcess.map((round, index) => (
                  <li key={`${round.title}-${index}`}>
                    <span className="selection-step">{index + 1}</span>
                    <div>
                      <h3>{round.title}</h3>
                      <p>{round.details}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                title="Selection process not listed yet"
                description={user?.role === 'admin' ? 'Add interview rounds to create the company timeline.' : 'The company selection process has not been added yet.'}
              />
            )}
          </section>
        ) : currentTab.kind === 'experiences' ? (
          experiences.length ? (
            <section className="company-experience-grid" aria-label="Interview experiences">
              {experiences.map((experience) => {
                const owner = user && String(user.id || user._id) === String(authorId(experience.author));
                const isAdmin = user?.role === 'admin';
                return (
                  <article className="company-experience-card" key={experience._id}>
                    <div className="company-experience-title">
                      <div>
                        {experience.author?.name && <h2>{experience.author.name}</h2>}
                        <p>{experience.role} · {experience.year}</p>
                      </div>
                      {(owner || isAdmin) && (
                        <button type="button" className="experience-delete-button" onClick={() => deleteExperience(experience)} aria-label="Delete interview experience">
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    <div className="company-experience-meta">
                      {experience.author?._id && <Link to={`/users/${authorId(experience.author)}`}>View contributor profile</Link>}
                      {experience.college?.name && <span>{experience.college.name}</span>}
                    </div>
                    <p className="company-experience-summary">{experience.summary}</p>
                    {experience.rounds?.length > 0 && (
                      <div className="experience-round-list">
                        {experience.rounds.map((round, index) => (
                          <div key={`${round.title}-${index}`}>
                            <strong>{index + 1}. {round.title}</strong>
                            <p>{round.details}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {experience.tips && <p className="experience-tips"><strong>Tips:</strong> {experience.tips}</p>}
                  </article>
                );
              })}
            </section>
          ) : (
            <div className="company-empty-panel">
              <EmptyState title="No interview experiences yet" description={`Be the first to share how your ${company.name} interview went.`} />
              <button type="button" className="placement-primary-button" onClick={openExperienceForm}>Share your experience</button>
            </div>
          )
        ) : resources.length ? (
          <AnimatePresence mode="popLayout">
            <section className="company-resource-grid" aria-label={currentTab.label}>
              {resources.map((resource) => (
                <ResourceCard
                  key={resource._id}
                  resource={resource}
                  onToggle={toggleResource}
                  onDownload={handleDownload}
                  downloading={downloadingId === resource._id}
                />
              ))}
            </section>
          </AnimatePresence>
        ) : (
          <div className="company-empty-panel">
            <EmptyState title={`No ${currentTab.label.toLowerCase()} yet`} description={`Resources tagged for ${company.name} will appear here when students share them.`} />
            <button type="button" className="placement-primary-button" onClick={uploadCompanyMaterial}>Upload material for {company.name}</button>
          </div>
        )}
      </div>

      <Modal open={shareChoiceOpen} onClose={() => setShareChoiceOpen(false)} title={`Contribute to ${company.name}`}>
        <div className="company-share-options">
          <p>Help students prepare by sharing a real interview story or a useful resource.</p>
          <button type="button" className="placement-primary-button" onClick={openExperienceForm}>
            <BookOpen size={17} /> Share an interview experience
          </button>
          <button type="button" className="placement-secondary-button" onClick={uploadCompanyMaterial}>
            <UploadCloud size={17} /> Upload preparation material
          </button>
        </div>
      </Modal>

      <Modal open={experienceOpen} onClose={() => setExperienceOpen(false)} title={`Share your ${company.name} experience`}>
        <form className="experience-form" onSubmit={submitExperience}>
          <label className="placement-field">
            <span>College</span>
            <select name="college" value={experienceForm.college} onChange={updateExperienceField} required>
              <option value="">Select your college</option>
              {colleges.map((college) => <option value={college._id} key={college._id}>{college.name}</option>)}
            </select>
          </label>
          <div className="experience-field-row">
            <label className="placement-field">
              <span>Interview year</span>
              <input name="year" type="number" min="2000" max={new Date().getFullYear() + 1} value={experienceForm.year} onChange={updateExperienceField} required />
            </label>
            <label className="placement-field">
              <span>Role / track</span>
              <input name="role" maxLength="120" value={experienceForm.role} onChange={updateExperienceField} placeholder="Enter the role title" required />
            </label>
          </div>
          <div className="experience-rounds-heading">
            <span>Interview rounds</span>
            <button type="button" onClick={() => setExperienceForm((current) => ({ ...current, rounds: [...current.rounds, { ...emptyRound }] }))} disabled={experienceForm.rounds.length >= 12}>
              <Plus size={14} /> Add round
            </button>
          </div>
          {experienceForm.rounds.map((round, index) => (
            <fieldset className="experience-round-fields" key={index}>
              <legend>Round {index + 1}</legend>
              {experienceForm.rounds.length > 1 && (
                <button type="button" className="experience-remove-round" aria-label={`Remove round ${index + 1}`} onClick={() => setExperienceForm((current) => ({ ...current, rounds: current.rounds.filter((_, roundIndex) => roundIndex !== index) }))}>
                  <X size={15} />
                </button>
              )}
              <label className="placement-field">
                <span>Round title</span>
                <input value={round.title} maxLength="150" onChange={(event) => updateExperienceRound(index, 'title', event.target.value)} placeholder="Enter round title" required />
              </label>
              <label className="placement-field">
                <span>What happened?</span>
                <textarea value={round.details} maxLength="2000" rows="2" onChange={(event) => updateExperienceRound(index, 'details', event.target.value)} placeholder="Topics, format, and questions…" required />
              </label>
            </fieldset>
          ))}
          <label className="placement-field">
            <span>Experience summary</span>
            <textarea name="summary" value={experienceForm.summary} maxLength="4000" rows="3" onChange={updateExperienceField} placeholder="Describe the overall process and outcome." required />
          </label>
          <label className="placement-field">
            <span>Tips for other students</span>
            <textarea name="tips" value={experienceForm.tips} maxLength="3000" rows="3" onChange={updateExperienceField} placeholder="What should candidates prepare?" required />
          </label>
          <button className="placement-primary-button" type="submit" disabled={experienceBusy}>
            {experienceBusy ? 'Sharing…' : 'Share experience'}
          </button>
        </form>
      </Modal>

      <Modal open={selectionEditorOpen} onClose={() => setSelectionEditorOpen(false)} title={`Edit ${company.name} selection process`}>
        <form className="experience-form" onSubmit={saveSelectionProcess}>
          <p className="selection-editor-description">Add each stage in the order candidates usually complete it. This timeline is public.</p>
          {selectionForm.map((round, index) => (
            <fieldset className="experience-round-fields" key={index}>
              <legend>Step {index + 1}</legend>
              <button type="button" className="experience-remove-round" aria-label={`Remove step ${index + 1}`} onClick={() => setSelectionForm((current) => current.filter((_, roundIndex) => roundIndex !== index))}>
                <X size={15} />
              </button>
              <label className="placement-field">
                <span>Step title</span>
                <input value={round.title} maxLength="150" onChange={(event) => updateSelectionRound(index, 'title', event.target.value)} required />
              </label>
              <label className="placement-field">
                <span>Details</span>
                <textarea value={round.details} maxLength="2000" rows="2" onChange={(event) => updateSelectionRound(index, 'details', event.target.value)} required />
              </label>
            </fieldset>
          ))}
          <button type="button" className="placement-secondary-button" onClick={() => setSelectionForm((current) => [...current, { ...emptyRound }])} disabled={selectionForm.length >= 20}>
            <Plus size={15} /> Add selection step
          </button>
          <button className="placement-primary-button" type="submit" disabled={selectionBusy || selectionForm.some(({ title, details }) => !title.trim() || !details.trim())}>
            {selectionBusy ? 'Saving…' : 'Save selection process'}
          </button>
        </form>
      </Modal>
    </main>
  );
}
