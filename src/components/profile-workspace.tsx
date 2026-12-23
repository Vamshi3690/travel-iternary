"use client";

import { useEffect, useState } from "react";
import placesData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { TravelDiary } from "@/components/travel-diary";
import { RewardsWallet } from "@/components/rewards-wallet";
import { dietOptions, pacingRules, stayOptions, transitOptions, templateLink, type TravelProfile, type TripSnapshot, type Pacing, type Transit, type StayTier, type FoodPersona } from "@/lib/travel-profile";

type Props = {
  profile: TravelProfile; update: (patch: Partial<TravelProfile>) => void; savedPlaces: string[];
  toggleFood: (id: string) => void; togglePlace: (id: string) => void; addToTrip: (id: string, day: number) => void; activeDay: number; hasStops: boolean;
  saveTrip: () => void; saveDraft: () => void; loadTrip: (trip: TripSnapshot) => void; sharedTrip: TripSnapshot | null;
  currentTrip: TripSnapshot;
  notify: (message: string) => void;
};

export function ProfileWorkspace({ profile, update, savedPlaces, toggleFood, togglePlace, addToTrip, activeDay, hasStops, saveTrip, saveDraft, loadTrip, sharedTrip, currentTrip, notify }: Props) {
  const [vaultTab, setVaultTab] = useState("Drafts");
  const [vaultModule, setVaultModule] = useState("My Itineraries");
  const [gemFilter, setGemFilter] = useState("All");
  const [panel, setPanel] = useState("Identity");
  const [link, setLink] = useState("");
  useEffect(() => { if (sharedTrip) { setPanel("Trip vault"); setVaultTab("Shared With Me"); } }, [sharedTrip]);
  useEffect(() => {
    if (window.location.hash.startsWith("#travelogue=")) {
      setPanel("Trip vault"); setVaultModule("Travel Diary");
      document.getElementById("profile")?.scrollIntoView();
    }
  }, []);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const trips = profile.vault.filter((trip) => {
    if (vaultTab === "Shared With Me") return trip.shared;
    if (trip.shared) return false;
    if (vaultTab === "Drafts") return trip.draft || !trip.stops.length;
    if (trip.draft || !trip.stops.length) return false;
    const end = new Date(`${trip.startDate}T12:00:00`);
    end.setDate(end.getDate() + trip.dayCount - 1);
    const endDate = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
    return vaultTab === "Past Trips" ? endDate < today : endDate >= today;
  });
  const gems = [
    ...placesData.places.filter((p) => savedPlaces.includes(p.id)).map((p) => ({ id: p.id, name: p.name, type: "Places", area: p.cluster })),
    ...foodData.spots.filter((p) => profile.savedFood.includes(p.id)).map((p) => ({ id: p.id, name: p.name, type: "Food Spots", area: p.neighborhood })),
  ];
  function changeTrip(id: string, patch: Partial<TripSnapshot>) {
    update({ vault: profile.vault.map((trip) => trip.id === id ? { ...trip, ...patch } : trip) });
  }
  async function copy(value: string) {
    setLink(value);
    try { await navigator.clipboard.writeText(value); notify("Link copied."); }
    catch { notify("Select and copy the link shown below."); }
  }
  return <section id="profile" className="profile-workspace" aria-labelledby="profile-title">
    <header className="profile-heading"><div><p className="eyebrow">YOUR WAYFOUND SPACE</p><h2 id="profile-title">My profile</h2><p>Travel defaults, saved ideas and your trip collection.</p></div><span className="profile-saved" role="status">● Saved on this device</span></header>
    <div className="profile-tabs" role="group" aria-label="Profile sections">{["Identity", "Smart defaults", "Trip vault", "Account"].map((item) => <button key={item} type="button" aria-pressed={panel === item} onClick={() => { setPanel(item); setLink(""); }}>{item}</button>)}</div>
    {panel === "Identity" && <div className="profile-card">
      <div className="profile-identity"><div className="profile-avatar">{profile.avatar ? <img src={profile.avatar} alt="Your avatar" /> : (profile.fullName.trim()[0] || "T").toUpperCase()}</div><div><h3>{profile.fullName || "Traveler"}</h3><span className="profile-tier">Free Explorer</span></div></div>
      <div className="profile-fields">
        <label>Full name<input value={profile.fullName} maxLength={60} onChange={(e) => update({ fullName: e.target.value })} /></label>
        <label>Username<input value={profile.username} maxLength={30} placeholder="yourname" onChange={(e) => update({ username: e.target.value.replace(/[^a-zA-Z0-9_]/g, "") })} /><small>Handle preview: @{profile.username || "yourname"}</small></label>
        <label>Home city<input value={profile.homeCity} maxLength={80} placeholder="e.g. Hyderabad" onChange={(e) => update({ homeCity: e.target.value })} /></label>
        <label>Avatar image<input type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 500000) { notify("Choose an image smaller than 500 KB."); return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === "string") update({ avatar: reader.result }); }; reader.readAsDataURL(file); }} />{profile.avatar && <button type="button" onClick={() => update({ avatar: "" })}>Remove image</button>}</label>
      </div>
      <div className="profile-stats">{[["Cities explored", gems.length || profile.vault.length ? 1 : 0], ["Trips built", profile.vault.length], ["Saved gems", gems.length], ["Templates cloned", profile.templatesCloned]].map(([label, count]) => <div key={label}><strong>{count}</strong><span>{label}</span></div>)}</div>
    </div>}
    {panel === "Smart defaults" && <div className="profile-card profile-defaults">
      <div><h3>Dining persona</h3><p>Used when suggesting meal stops.</p><div className="profile-pills">{([["Menu Seeker", "Famous Menus"], ["Aesthetic Cafe", "Aesthetic Cafes"], ["Student Budget", "Student Budget <₹200"] ] as [FoodPersona, string][]).map(([value, label]) => <button key={value} type="button" aria-pressed={profile.foodPersona === value} onClick={() => update({ foodPersona: value })}>{label}</button>)}</div></div>
      <div><h3>Dietary preferences</h3><p>Meal suggestions must match every selected tag. Confirm options with the venue.</p><div className="profile-pills">{dietOptions.map((diet) => <button key={diet} type="button" aria-pressed={profile.dietary.includes(diet)} onClick={() => update({ dietary: profile.dietary.includes(diet) ? profile.dietary.filter((d) => d !== diet) : [...profile.dietary, diet] })}>{diet}</button>)}</div></div>
      <div><h3>Daily pacing</h3><div className="profile-pills">{(Object.keys(pacingRules) as Pacing[]).map((value) => <button key={value} type="button" aria-pressed={profile.pacing === value} onClick={() => update({ pacing: value })}>{pacingRules[value].label}</button>)}</div><p>{pacingRules[profile.pacing].buffer} minute rest buffer between stops.</p></div>
      <div className="profile-fields"><label>Preferred transit<select value={profile.transit} onChange={(e) => update({ transit: e.target.value as Transit })}>{Object.entries(transitOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Stay preference<select value={profile.stayTier} onChange={(e) => update({ stayTier: e.target.value as StayTier })}>{Object.entries(stayOptions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><small>Saved for future stay suggestions.</small></label><label>Daily budget (₹)<input type="number" min="0" max="1000000" value={profile.dailyBudget} onChange={(e) => update({ dailyBudget: Math.max(0, Math.min(1000000, Number(e.target.value))) })} /></label></div>
    </div>}
    {panel === "Trip vault" && <div className="profile-card"><div className="profile-pills vault-modules" role="group" aria-label="Trip vault sections">{["My Itineraries", "Saved Bookmarks", "Travel Diary"].map((module) => <button key={module} type="button" aria-pressed={vaultModule === module} onClick={() => setVaultModule(module)}>{module}</button>)}</div>
      {vaultModule === "My Itineraries" && <><div className="profile-row"><div><h3>Trip vault</h3><p>Save a copy of your current itinerary.</p></div><div className="profile-inline"><button type="button" onClick={() => { saveDraft(); setVaultTab("Drafts"); }}>Save as draft</button><button className="profile-primary" type="button" disabled={!hasStops} onClick={() => { saveTrip(); setVaultTab("Upcoming"); }}>Save current trip</button></div></div>
      <div className="profile-pills">{["Upcoming", "Drafts", "Past Trips", "Shared With Me"].map((tab) => <button key={tab} type="button" aria-pressed={vaultTab === tab} onClick={() => setVaultTab(tab)}>{tab}</button>)}</div>
      {sharedTrip && <div className="vault-item"><strong>Shared link: {sharedTrip.name}</strong><p>Open this template to copy it into your itinerary.</p><button type="button" onClick={() => loadTrip(sharedTrip)}>Use template</button></div>}
      {trips.length ? trips.map((trip) => <article className="vault-item" key={trip.id}><div className="profile-row"><div><strong>{trip.name}</strong><p>{trip.startDate} · {trip.dayCount} days · {trip.stops.length} stops</p></div><button type="button" onClick={() => loadTrip(trip)}>Open trip</button></div>
        {!trip.shared && <><label className="profile-link">Trip name<input value={trip.name} maxLength={80} onChange={(e) => changeTrip(trip.id, { name: e.target.value })} /></label>
          {trip.draft && <button type="button" disabled={!trip.stops.length} onClick={() => { changeTrip(trip.id, { draft: false }); setVaultTab("Upcoming"); }}>Move to trips</button>}
          <label className="vault-publish"><input type="checkbox" checked={trip.published} disabled={!trip.stops.length} onChange={(e) => changeTrip(trip.id, { published: e.target.checked })} /> Publish as Public Template</label>{trip.published && <><button type="button" onClick={() => void copy(templateLink(trip))}>Copy template link</button><small>Anyone with the link can open this snapshot. Previously copied links cannot be revoked.</small></>}</>}
        <button type="button" onClick={() => update({ vault: profile.vault.filter((t) => t.id !== trip.id) })}>Remove from vault</button>
      </article>) : <p className="profile-empty">No trips in this collection yet.</p>}
      {link && <label className="profile-link">Template link<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>}
      </>}
      {vaultModule === "Saved Bookmarks" && <>
      <h3 className="profile-subtitle">Saved gems</h3><div className="profile-pills">{["All", "Places", "Food Spots", "Stays"].map((filter) => <button key={filter} type="button" aria-pressed={gemFilter === filter} onClick={() => setGemFilter(filter)}>{filter}</button>)}</div>
      <div className="gem-grid">{gems.filter((g) => gemFilter === "All" || g.type === gemFilter).map((gem) => <article className="vault-item" key={gem.id}><small>{gem.type}</small><strong>{gem.name}</strong><p>{gem.area}</p><button type="button" onClick={() => addToTrip(gem.id, activeDay)}>Add to Day {activeDay}</button><button type="button" onClick={() => gem.type === "Food Spots" ? toggleFood(gem.id) : togglePlace(gem.id)}>Remove save</button></article>)}</div>
      {!gems.some((g) => gemFilter === "All" || g.type === gemFilter) && <p className="profile-empty">No saved {gemFilter === "All" ? "gems" : gemFilter.toLowerCase()} yet.</p>}
      </>}
      {vaultModule === "Travel Diary" && <TravelDiary trips={[...((currentTrip.stops.length || currentTrip.stays?.length) ? [currentTrip] : []), ...profile.vault]} authorName={profile.fullName} notify={notify} />}
    </div>}
    {panel === "Account" && <div className="profile-card profile-defaults"><RewardsWallet notify={notify} /><div><span className="profile-tier">Free Explorer</span><h3>Subscription</h3><p>Local guide, trip planning and saved collections are available on this device.</p><button className="profile-primary" type="button" onClick={() => notify("Connect Stripe env vars to enable Pro checkout.")}>Upgrade to Pro</button><small>Or redeem 250 / 500 Explorer Points above to unlock Pro days free.</small></div><div><h3>Offline downloads</h3><p>City packs require Pro. Offline downloads are not connected in this version.</p></div><div><h3>Referrals</h3><p>Invite tracking and rewards require an account service. No referrals tracked yet.</p></div></div>}
  </section>;
}
