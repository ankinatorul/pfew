export const dynamic = "force-dynamic";
import Link from "next/link";
import { SignOutForm } from "../../components/account-menu";
import { access } from "../../lib/access";
import { accountProfile } from "../../lib/account-profile";
export default async function Profile() {
  const { user } = await access();
  const profile = accountProfile(user);
  return (
    <>
      <h1>Account</h1>
      <section className="card profile-card">
        <div className="profile-identity">
          <div>
            <h2>{profile.name}</h2>
            {profile.email && <p>{profile.email}</p>}
          </div>
        </div>
        <div className="actions">
          <Link className="button secondary" href="/profile/checks">
            Check app setup ↗
          </Link>
          <SignOutForm />
        </div>
      </section>
      <section>
        <a className="button secondary" href="/offline.html">
          Manage offline downloads
        </a>
        <Link className="button secondary" href="/help">
          Help &amp; Support
        </Link>
      </section>
    </>
  );
}
