import { PlaceExplorer } from "@/components/place-explorer";

export default function Home() {
  return <main>
    <section className="hero">
      <p className="eyebrow"><span /> A FIELD GUIDE FOR FIRST ARRIVALS</p>
      <p className="hero-kicker">EXPLORER / 01 · TELANGANA, INDIA</p>
      <h1>Find the <em>Hyderabad</em><br className="desktop-break" /> worth remembering.</h1>
      <p className="intro">Explore 53 places across Hyderabad, from the old city’s landmarks to lakes, gardens and day trips. Search by place, neighborhood or what you feel like doing.</p>
      <a className="text-link" href="#shortlist">Explore all places <span aria-hidden="true">↓</span></a>
    </section>
    <PlaceExplorer />
    <aside className="guide-note" id="about"><span className="note-icon" aria-hidden="true">✳</span><div><p className="eyebrow">A NOTE FROM THE GUIDE</p><p>Hours, descriptions and visit suggestions come from the supplied places list and have not been independently checked. Confirm current hours, entry rules and prices with each place before visiting.</p></div></aside>
    <footer><span>Wayfound Guides</span><span>53 places · Source details unverified</span></footer>
  </main>;
}
