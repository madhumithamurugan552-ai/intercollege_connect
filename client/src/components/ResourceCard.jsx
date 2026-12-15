import { motion } from 'framer-motion';
import { Bookmark, Download, Heart, Star, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resourceFileExtensions } from '../utils/resourceFiles';
import { optimizedImageUrl } from '../utils/imageUrl';
import { formatCount, formatRating } from '../utils/realData';

export default function ResourceCard({ resource, onToggle, onDownload, downloading = false, showContributorAvatar = true }) {
  const contributorId = resource.uploader?._id || resource.uploader?.id;
  const contributorName = resource.uploader?.name?.trim() || '';
  const contributorAvatar = resource.uploader?.avatar;
  const hasContributor = Boolean(contributorId || contributorName || contributorAvatar);
  const context = [resource.college?.name, resource.department, resource.subject].filter(Boolean).join(' · ');
  return (
    <motion.article
      className="explore-resource-card"
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
    >
      <div className="explore-resource-main">
        <div className="explore-card-tags">
          {resource.category?.name && <span className="explore-category-tag">{resource.category.name}</span>}
          {resourceFileExtensions[resource.fileType] && <span className="explore-file-tag">{resourceFileExtensions[resource.fileType]}</span>}
        </div>
        <h3><Link to={`/resources/${resource._id}`}>{resource.title}</Link></h3>
        {resource.description && <p className="explore-resource-description">{resource.description}</p>}
        {context && <p className="explore-resource-context">{context}</p>}
        {(hasContributor || resource.createdAt) && (
          <div className="explore-contributor">
            {showContributorAvatar && hasContributor && (
              <>
                {contributorId ? (
                  <Link className="explore-contributor-avatar" to={`/users/${contributorId}`} aria-label={contributorName ? `View ${contributorName} profile` : 'View contributor profile'}>
                    {contributorAvatar
                      ? <img src={optimizedImageUrl(contributorAvatar, 80)} alt="" loading="lazy" decoding="async" />
                      : contributorName ? contributorName.slice(0, 1).toUpperCase() : <UserRound size={16} />}
                  </Link>
                ) : (
                  <span className="explore-contributor-avatar" aria-hidden="true">
                    {contributorAvatar
                      ? <img src={optimizedImageUrl(contributorAvatar, 80)} alt="" loading="lazy" decoding="async" />
                      : contributorName ? contributorName.slice(0, 1).toUpperCase() : <UserRound size={16} />}
                  </span>
                )}
              </>
            )}
            {contributorName && (contributorId
              ? <Link className="explore-contributor-name" to={`/users/${contributorId}`}>{contributorName}</Link>
              : <span className="explore-contributor-name">{contributorName}</span>)}
            {resource.createdAt && <time dateTime={resource.createdAt}>
              {new Date(resource.createdAt).toLocaleDateString(undefined, { month: 'short', day: '2-digit' })}
            </time>}
          </div>
        )}
      </div>

      <div className="explore-card-footer">
        <div className="explore-card-stats">
          <span><Download size={15} />{formatCount(resource.downloadCount)}</span>
          <span><Star size={15} />{formatRating(resource.avgRating)}</span>
          <span><Heart size={15} />{formatCount(resource.likesCount)}</span>
        </div>
        <div className="explore-card-actions">
          {onToggle && <button
            type="button"
            className={`explore-icon-button${resource.likedByMe ? ' is-active' : ''}`}
            aria-label={resource.likedByMe ? 'Unlike resource' : 'Like resource'}
            aria-pressed={Boolean(resource.likedByMe)}
            onClick={() => onToggle?.(resource, 'like')}
          ><Heart size={17} fill={resource.likedByMe ? 'currentColor' : 'none'} /></button>}
          {onToggle && <button
            type="button"
            className={`explore-icon-button${resource.bookmarkedByMe ? ' is-active' : ''}`}
            aria-label={resource.bookmarkedByMe ? 'Remove bookmark' : 'Bookmark resource'}
            aria-pressed={Boolean(resource.bookmarkedByMe)}
            onClick={() => onToggle?.(resource, 'bookmark')}
          ><Bookmark size={16} fill={resource.bookmarkedByMe ? 'currentColor' : 'none'} /></button>}
        </div>
        <div className="explore-card-cta">
          <Link className="explore-preview-button" to={`/resources/${resource._id}`}>Preview</Link>
          {onDownload && <button className="explore-download-button" type="button" disabled={downloading} onClick={() => onDownload(resource)}>
            <Download size={15} />{downloading ? 'Downloading…' : 'Download'}
          </button>}
        </div>
      </div>
    </motion.article>
  );
}
