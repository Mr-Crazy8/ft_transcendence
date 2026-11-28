import Header from "../components/header"
import Footer from "../components/footer"

const sectionTitle = "text-xl font-semibold text-white"
const body = "text-sm leading-relaxed text-slate-400"
const list = "list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-400"

export default function Terms() {
  return (
    <div className="min-h-screen flex flex-col bg-[#0c0d12] text-slate-300 antialiased selection:bg-indigo-600 selection:text-white">
      <Header />

      <main className="flex-1 px-6 py-14">
        <article className="mx-auto max-w-3xl space-y-8">
          <header className="space-y-2 border-b border-[#1c1f29] pb-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              Legal
            </p>
            <h1 className="font-serif text-4xl text-white">Terms of Service</h1>
            <p className="text-sm text-slate-500">Last updated: 27 November 2026</p>
          </header>

          <section className="space-y-3">
            <h2 className={sectionTitle}>1. Acceptance</h2>
            <p className={body}>
              By creating an account or using FD Transcendence, you agree to these Terms of
              Service and to the Privacy Policy. If you do not agree, do not use the
              application.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>2. About the service</h2>
            <p className={body}>
              FD Transcendence is a non-commercial student project created for the 42
              curriculum. It provides accounts, profiles, posts, comments, likes, avatars and
              chat features. The service is provided for learning and evaluation purposes and
              may change, be suspended or be reset without notice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>3. Accounts</h2>
            <ul className={list}>
              <li>You must provide accurate information when registering.</li>
              <li>
                You are responsible for keeping your password and session secure and for all
                activity performed through your account.
              </li>
              <li>Do not share your account or impersonate another person.</li>
              <li>
                You must be old enough to consent to online services under the law that applies
                to you. The service is not intended for children under 16.
              </li>
              <li>
                We may suspend or delete an account that violates these terms or disrupts the
                service.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>4. Acceptable use</h2>
            <p className={body}>You agree not to:</p>
            <ul className={list}>
              <li>post or send illegal, threatening, harassing, hateful or sexually exploitative content;</li>
              <li>spam, advertise unrelated products or repeatedly send unwanted messages;</li>
              <li>impersonate another person or misrepresent your identity or expertise;</li>
              <li>upload malware or attempt to compromise the application, other accounts or the database;</li>
              <li>attempt to bypass authentication, rate limits or access controls;</li>
              <li>scrape, overload or automate requests in a way that harms the service;</li>
              <li>upload content you do not have the right to share.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>5. Your content</h2>
            <p className={body}>
              You keep ownership of the posts, comments, messages and images you create. By
              publishing them, you grant the project a non-exclusive permission to store and
              display that content to the users and features for which you shared it. You are
              responsible for the content you publish and for ensuring it does not violate these
              terms or the rights of others.
            </p>
            <p className={body}>
              Content you mark as private or send in a conversation is shown only to the
              intended recipients through the application, but no online service can guarantee
              absolute confidentiality.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>6. Moderation and removal</h2>
            <p className={body}>
              We may review, remove or restrict access to content that violates these terms or
              applicable law. We may also suspend or terminate accounts responsible for such
              content. Because this is a student project, moderation may be limited and may rely
              on reports from users. To report content, contact the maintainers through the
              project repository.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>7. Privacy</h2>
            <p className={body}>
              The Privacy Policy explains what data is stored and how it is used. By using the
              service you acknowledge that account data, content and technical data are handled
              as described there.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>8. Third-party services</h2>
            <p className={body}>
              If you choose Google login, you also use Google's authentication service and
              agree to Google's terms. Password-reset emails are delivered through the email
              provider configured by the operator. The project is not responsible for the
              availability or policies of those third parties.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>9. Availability and changes</h2>
            <p className={body}>
              The service is provided as-is and without a service-level agreement. Features may
              be added, changed or removed, and data may be lost if the project database is
              reset. We are not obligated to provide backups or to keep the service online.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>10. Disclaimer and limitation of liability</h2>
            <p className={body}>
              To the maximum extent permitted by law, the project and its contributors are not
              liable for indirect, incidental or consequential damages, loss of data, loss of
              account access or content posted by users. Nothing in these terms excludes
              liability that cannot be excluded by applicable law.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>11. Intellectual property</h2>
            <p className={body}>
              The application's code, interface and documentation belong to the project
              contributors unless stated otherwise. These terms do not grant you a licence to
              copy, redistribute or reuse the application beyond normal use of the service.
              Content ownership remains with the user who created it.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>12. Termination</h2>
            <p className={body}>
              You can delete your account at any time from Settings. We may suspend or terminate
              access for violations of these terms, for security reasons or when the project is
              discontinued. Sections that by their nature should survive termination, such as
              disclaimers and content licences for already-published content, will survive.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>13. Changes to these terms</h2>
            <p className={body}>
              We may update these terms as the project evolves. The "Last updated" date at the
              top shows the current version. Continued use after a change means you accept the
              updated terms.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className={sectionTitle}>14. Contact</h2>
            <p className={body}>
              For questions about these terms, open an issue in the project repository:
              {" "}
              <a
                className="text-indigo-400 underline underline-offset-4 hover:text-indigo-300"
                href="https://github.com/alijr2018/ft_transcendence"
                target="_blank"
                rel="noreferrer"
              >
                github.com/alijr2018/ft_transcendence
              </a>
              .
            </p>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  )
}
