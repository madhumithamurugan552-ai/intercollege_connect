import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

const pages = {
  privacy: {
    label: 'Privacy policy',
    title: 'Your information, handled with care',
    intro: 'This policy explains what InterCollege Connect stores to provide student accounts, resource sharing, and placement preparation.',
    sections: [
      ['Information you provide', 'We store your name, email, college, university, department, degree, academic year, profile image, and the time you accept our Terms and Privacy Policy. Passwords are stored as bcrypt hashes and are never shown to administrators.'],
      ['Activity and shared content', 'Bookmarks, views, downloads, likes, ratings, comments, and reports are recorded to provide these features and maintain accurate resource statistics. Public contributor profiles show your name, college, department, badge, rank, avatar, and upload totals.'],
      ['Storage and service providers', 'Account and activity records are stored in our Supabase database. Resource files and profile images are stored with Cloudinary. We use account and activity information to operate the service, secure accounts, provide resource features, and maintain aggregate statistics. We do not sell personal information.'],
      ['Retention and deletion', 'We retain account information and account-linked activity while your account is active. You can request deletion from Profile settings; this removes your account, uploads, stored files, and associated activity from the student directory. Limited administrator audit records are retained only as long as needed for security and legal accountability, then deleted; they do not contain passwords, verification tokens, or reset tokens.'],
      ['Your choices', 'You can edit your profile, change your password, remove bookmarks, delete your uploads, or request account deletion from Profile settings. Keep your password private and contact support if you believe your account is compromised.']
    ]
  },
  terms: {
    label: 'Terms of use',
    title: 'Share responsibly. Learn together.',
    intro: 'By using InterCollege Connect, you agree to follow these terms and the policies of your college and the people who create the material you share.',
    sections: [
      ['Use your own account', 'Provide accurate account details, protect your login credentials, and do not impersonate another person or bypass account restrictions.'],
      ['Respect creators and classmates', 'Only upload materials you have permission to share. Do not post personal data, harmful content, unlawful material, or content that infringes someone else’s rights.'],
      ['Community conduct', 'Use comments, reports, and feedback respectfully. Do not abuse, harass, spam, or interfere with the platform or other people’s accounts.'],
      ['Content and account actions', 'You remain responsible for content you submit. You can remove your uploads or delete your account in Profile settings. We may remove content or restrict accounts to address safety, legal, or policy concerns.'],
      ['Service availability', 'Resources and placement information are contributed by users and may be incomplete or out of date. Use your judgment and verify important academic or recruitment details with the relevant institution or company.']
    ]
  }
};

export default function LegalPage({ kind }) {
  const page = pages[kind] || pages.privacy;
  return (
    <main className="legal-page page-shell">
      <Link to="/profile" className="back-link"><ArrowLeft size={16} /> Back to Profile</Link>
      <article className="legal-card glass-card">
        <span className="eyebrow">{page.label}</span>
        <h1>{page.title}</h1>
        <p className="legal-intro">{page.intro}</p>
        {page.sections.map(([heading, content]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{content}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
