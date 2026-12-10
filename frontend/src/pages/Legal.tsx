import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LogoMark } from "../components/icons";

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? "support@your-domain.example";
const UPDATED = "1 December 2026";

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-4 py-4">
          <LogoMark size={28} />
          <Link to="/" className="text-lg font-semibold tracking-tight">
            NutriTrack
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-display text-5xl leading-tight">{title}</h1>
        <p className="mt-3 text-sm text-ink-soft">Last updated {UPDATED}</p>
        <div className="mt-6 flex flex-col gap-5 text-sm leading-relaxed text-ink [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
          {children}
        </div>
        <p className="mt-10 text-sm">
          <Link to="/login" className="font-semibold underline underline-offset-4">
            Back to NutriTrack
          </Link>
        </p>
      </main>
    </div>
  );
}

export function Terms() {
  return (
    <LegalLayout title="Terms of Use">
      <p>By creating an account or using NutriTrack you agree to these terms. If you don&rsquo;t agree, please don&rsquo;t use the service.</p>
      <h2>Who can use NutriTrack</h2>
      <p>You must be at least 13 years old. If you are under 18, use NutriTrack with the knowledge of a parent or guardian. You are responsible for keeping your password secret and for activity on your account.</p>
      <h2>Not medical advice</h2>
      <p>NutriTrack gives estimates. Calorie and macro targets are calculated from standard formulas and the details you enter; food values come from a shared database, from you, or from AI estimates, and can be wrong. NutriTrack is not a medical service and does not replace advice from a doctor or registered dietitian. Talk to a professional before making big changes to how you eat, especially if you are pregnant, have a medical condition, or have a history of disordered eating. If tracking food is bad for how you feel, it&rsquo;s fine to stop.</p>
      <h2>Your content</h2>
      <p>The foods, recipes, weights and notes you enter belong to you. You give us permission to store and process them only to run the service for you. You can export or delete your data at any time from Settings.</p>
      <h2>Acceptable use</h2>
      <ul>
        <li>Don&rsquo;t attempt to access other people&rsquo;s accounts or data, or to disrupt the service.</li>
        <li>Don&rsquo;t use automated tools to create accounts or to overload the service.</li>
        <li>Don&rsquo;t put unlawful or abusive content in food names, recipes or notes.</li>
      </ul>
      <h2>AI features</h2>
      <p>Describe a meal sends the text you type to an AI service to suggest foods and amounts. You review and can change every suggestion before anything is saved. Suggestions are estimates, not facts.</p>
      <h2>Availability and changes</h2>
      <p>We work to keep NutriTrack available but can&rsquo;t promise it will always be uninterrupted or error-free. We may change or end features, and we may suspend accounts that break these terms. We&rsquo;ll update this page when the terms change; continuing to use NutriTrack after a change means you accept it.</p>
      <h2>Liability</h2>
      <p>NutriTrack is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not liable for indirect or consequential losses arising from your use of the service, or for decisions you make based on its estimates. Nothing here limits rights you have under consumer law that cannot be limited.</p>
      <h2>Contact</h2>
      <p>Questions about these terms: <a className="font-semibold underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </LegalLayout>
  );
}

export function Privacy() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>This explains what NutriTrack collects, why, and the control you have. We don&rsquo;t sell your data and we don&rsquo;t show ads.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Account: your email address and a securely hashed password (we never store the password itself).</li>
        <li>Profile: display name, sex, date of birth, height, activity level, goal and unit preferences, which are used to calculate your targets.</li>
        <li>Diary: foods, recipes and meals you log, and weight entries you add.</li>
        <li>Describe a meal: the text you type and the suggestions returned, kept for up to 30 days.</li>
        <li>Technical: your IP address and browser type for security, rate limiting and your list of signed-in devices.</li>
      </ul>
      <p>Some of this (such as weight, and the food you eat) can reveal information about your health. We use it only to provide the service to you.</p>
      <h2>How we use it</h2>
      <p>To run your account, calculate targets, show your diary and progress, send account emails (verification, password reset, security notices), keep the service secure, and fix problems.</p>
      <h2>Who it&rsquo;s shared with</h2>
      <ul>
        <li>Hosting and email providers that run the service for us.</li>
        <li>Describe a meal only: the text you type is sent to Anthropic, which provides the AI model, to produce suggestions. It is not sent unless you use Describe a meal.</li>
        <li>Authorities, only where the law requires it.</li>
      </ul>
      <h2>Cookies</h2>
      <p>NutriTrack sets one essential cookie that keeps you signed in. It is HttpOnly, is only sent to our sign-in endpoints and is deleted when you log out. We don&rsquo;t use advertising or analytics cookies.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete your account. Deleting your account from Settings removes your profile, diary, recipes, weights and sessions. Data exports are deleted shortly after they&rsquo;re created. Backups are overwritten on their normal schedule.</p>
      <h2>Your choices</h2>
      <p>From Settings you can edit your details, export everything as JSON or CSV, see and end signed-in devices, and permanently delete your account. You can also ask us for access, correction or deletion by email, and where data-protection law applies to you (such as the GDPR) you may have additional rights, including to complain to your local regulator.</p>
      <h2>Security</h2>
      <p>Passwords are hashed with Argon2id, connections are encrypted, and sessions can be revoked. No system is perfectly secure; if a breach affects you we will tell you as the law requires.</p>
      <h2>Children</h2>
      <p>NutriTrack is not for children under 13 and we don&rsquo;t knowingly collect their data. If you believe a child has signed up, contact us and we will delete the account.</p>
      <h2>Contact</h2>
      <p><a className="font-semibold underline underline-offset-4" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </LegalLayout>
  );
}
