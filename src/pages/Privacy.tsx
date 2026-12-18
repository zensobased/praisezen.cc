// Privacy policy content.
import { useSeo, breadcrumbLd } from '../utils/seo';
import LegalPage from '../components/LegalPage';

const sections = [
  { id: 'summary', label: 'At a glance' },
  { id: 'data', label: 'Data we handle' },
  { id: 'use', label: 'How we use it' },
  { id: 'storage', label: 'Storage & providers' },
  { id: 'choices', label: 'Your choices' },
  { id: 'retention', label: 'Retention & deletion' },
  { id: 'contact', label: 'Contact' },
];

const Privacy = () => {
  useSeo({
    title: 'Privacy Policy | Zen',
    description:
      'Privacy policy for Zen — what information the client may handle, why it is needed, which parts stay in your browser, and the choices you have.',
    canonicalPath: '/privacy',
    jsonLd: breadcrumbLd('Privacy Policy', '/privacy'),
  });

  return (
    <LegalPage
      title='Privacy Policy'
      eyebrow='Privacy & data controls'
      revision='December 18, 2026'
      intro='This policy describes the information Zen’s hosted client may handle, why it is needed, and which parts stay in your browser. Zen has no sign-in; your library and preferences live on this device.'
      sections={sections}
    >
      <h2 id='summary'>1. At a glance</h2>
      <p>Zen is designed to minimize personal data. There is no sign-in, no login, and no cloud profile. Bookmarks, watch history, ratings, captions and preferences are stored in your browser on this device. We do not share or sell your personal information with anyone for marketing, advertising, or data-broker purposes. Zen is ad-free, and we do not use watch history to target or profile users.</p>

      <h2 id='data'>2. Data we handle</h2>
      <p>Depending on how you use the product, the following may be processed:</p>
      <ul>
        <li><strong>Library data on your device:</strong> bookmarks, watch-history episode numbers and progress, and episode ratings.</li>
        <li><strong>Preferences on your device:</strong> theme, language, caption style, the adult-content setting, interface layout and default server.</li>
        <li><strong>Community data:</strong> comments and replies you choose to post through the embedded comments widget are handled by that third-party service under its own policy.</li>
        <li><strong>Technical data:</strong> request, error, security, and service-health information processed by the hosting and infrastructure providers used by the project.</li>
        <li><strong>Network and request data:</strong> when your browser requests AniList metadata directly, AniList may receive your IP address, browser/network information, and the GraphQL query needed to answer the request. Zen does not route those AniList metadata requests through a Zen server.</li>
      </ul>
      <p>Do not put sensitive personal information in a comment, report, or help request. Anime metadata, cover art, descriptions, ratings, and airing data are obtained from third-party sources and are not personal data about you.</p>

      <h2 id='use'>3. How we use information</h2>
      <p>We use local browser data to make playback, bookmarks, history and preferences work on your device. Technical request data is used to deliver the site, prevent abuse, diagnose failures, and maintain security. We do not share or sell your personal information with anyone for marketing, advertising, or data-broker purposes.</p>
      <p>We may disclose information when necessary to provide a requested service through a provider, protect the service and users, investigate abuse, comply with law, or respond to a valid legal process.</p>

      <h2 id='storage'>4. Storage and third-party providers</h2>
      <p>Zen does not operate a visitor database. Anime metadata is fetched directly from AniList in the browser. Episode availability and selected episode metadata may be requested from Zen’s configured API, while TMDB may be used by that service for episode enrichment. Playback providers, hosting, and the comments widget have their own terms and privacy practices. A provider may receive the request data needed to answer a request.</p>
      <p>Security depends on the configuration and availability of those providers, the browser you use, and the project’s deployment. No online system can promise absolute security.</p>

      <h2 id='choices'>5. Your choices</h2>
      <p>You can clear watch history and My List from Settings, reset preferences, or clear site data in your browser at any time. Comments are loaded from theanimecommunity.com only when the Comments setting is enabled; turn it off in Settings to stop the widget from loading. Browser privacy controls or content blockers can prevent some features from working.</p>

      <h2 id='retention'>6. Retention, deletion, and children</h2>
      <p>Browser-only bookmarks, watch history, episode progress, ratings, player preferences, NSFW preference, and similar settings remain on the device until cleared in Settings or removed through browser controls. Because there is no sign-in, there is no server-side profile to delete.</p>
      <p>Zen is not directed to children under 13, or the higher minimum age required in your jurisdiction. Do not submit personal information if you do not meet the applicable age requirement. A parent or guardian can contact the project about a child’s information.</p>

      <h2 id='contact'>7. Contact and changes</h2>
      <p>For privacy questions, email <a href='mailto:sho.islam0311@proton.me'>sho.islam0311@proton.me</a>. For a technical privacy bug, use the <a href='https://github.com/zensobased/praisezen.cc/issues' target='_blank' rel='noreferrer'>project issue tracker</a>; do not publish private records.</p>
      <p>We may revise this policy when the product, providers, or legal requirements change. The revision date at the top of this page indicates which version you are reading.</p>
    </LegalPage>
  );
};

export default Privacy;
