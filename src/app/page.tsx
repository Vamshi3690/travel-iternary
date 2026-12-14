import { TravelExperience } from "@/components/travel-experience";

export default function Home() {
  return <main>
    <section className="hero" id="home">
      <p className="eyebrow"><span /> YOUR CITY, WELL SPENT</p>
      <p className="hero-kicker">HYDERABAD · TELANGANA, INDIA</p>
      <h1>Make room for <em>Hyderabad.</em></h1>
      <p className="intro">Find 53 places, save the ones that speak to you, and arrange your days around the city’s neighborhoods.</p>
      <a className="text-link" href="#itinerary">Plan your days <span aria-hidden="true">↓</span></a>
    </section>
    <TravelExperience />
    <aside className="guide-note" id="about"><span className="note-icon" aria-hidden="true">✳</span><div><p className="eyebrow">A NOTE FROM THE GUIDE</p><p>Hours, descriptions and visit suggestions come from the supplied places list and have not been independently checked. Confirm current hours, entry rules and prices with each place before visiting.</p></div></aside>
    <footer><span>Wayfound Guides</span><span>53 places · Source details unverified</span></footer>
  </main>;
}
