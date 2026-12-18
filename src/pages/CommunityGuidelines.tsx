// Community guidelines content.
import { Link } from 'react-router-dom';
import LegalPage from '../components/LegalPage';
import { useSeo, breadcrumbLd } from '../utils/seo';

const sections = [
  { id: 'be-human', label: 'Be human' },
  { id: 'not-allowed', label: 'Not allowed' },
  { id: 'reports', label: 'Reports' },
  { id: 'privacy', label: 'Privacy & safety' },
];

const CommunityGuidelines = () => {
  useSeo({
    title: 'Community Guidelines | Zen',
    description:
      'Community guidelines for Zen — how to take part in ratings, what is not allowed, and how reports work.',
    canonicalPath: '/community-guidelines',
    jsonLd: breadcrumbLd('Community Guidelines', '/community-guidelines'),
  });

  return (
    <LegalPage
      title='Community Guidelines'
      eyebrow='Community & safety'
      revision='August 29, 2026'
      intro='Zen’s community should make it easier to talk about anime, not harder to feel safe. These guidelines apply to ratings and any other community contribution.'
      sections={sections}
    >
      <h2 id='be-human'>1. Be human</h2>
      <p>Give other users room to enjoy different genres, languages, dubs, subtitles, and opinions. These guidelines apply wherever Zen provides a community surface, including ratings and reports.</p>

      <h2 id='not-allowed'>2. What is not allowed</h2>
      <ul>
        <li>Harassment, threats, hate, sexual exploitation, or content involving minors.</li>
        <li>Doxxing, personal information, impersonation, or attempts to identify private users.</li>
        <li>Spam, scams, referral abuse, malware, phishing, or links intended to compromise devices.</li>
        <li>Copyright-infringing uploads, stolen personal material, or instructions to attack the service.</li>
        <li>Repeated spoilers, deliberate misinformation, brigading, or attempts to evade a moderation action.</li>
      </ul>

      <h2 id='reports'>3. Reporting and moderation</h2>
      <p>For a product or playback defect, use the <a href='https://github.com/zensobased/praisezen.cc/issues' target='_blank' rel='noreferrer'>project issue tracker</a>.</p>
      <p>Reports should include the relevant URL, a concise description, and only the information needed to investigate. Maintainers may remove content, limit posting, or take no action when a report does not establish a violation. Actions may be temporary or permanent and may be applied without public discussion to protect privacy or safety. Do not use public issues to post passwords, private legal documents, or personal contact details.</p>

      <h2 id='privacy'>4. Privacy and safety</h2>
      <p>Do not publish your email address, location, school, phone number, passwords, private messages, or another person’s personal information. Read the <Link to='/privacy'>Privacy Policy</Link> to understand local storage, and use Settings to clear your history.</p>
    </LegalPage>
  );
};

export default CommunityGuidelines;
