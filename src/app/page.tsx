import { TravelExperience } from "@/components/travel-experience";
import placeData from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";

export default function Home() {
  return <main>
    <section className="hero" id="home">
      <p className="eyebrow"><span /> YOUR CITY, WELL SPENT</p>
      <p className="hero-kicker">HYDERABAD · TELANGANA, INDIA</p>
      <h1>Make room for <em>Hyderabad.</em></h1>
      <p className="intro">Explore {placeData.places.length} places and {foodData.spots.length} local food spots, save the ones that speak to you, and plan around the city’s neighborhoods.</p>
      <a className="text-link" href="#itinerary">Plan your days <span aria-hidden="true">↓</span></a>
    </section>
    <TravelExperience />
    <aside className="guide-note" id="about"><span className="note-icon" aria-hidden="true">✳</span><div><p className="eyebrow">A NOTE FROM THE GUIDE</p><p>Place and food details come from supplied lists and have not been independently checked. Confirm current hours, entry rules, menus, dietary options, and prices before visiting.</p></div></aside>
    <footer><span>Wayfound Guides</span><span>{placeData.places.length} places · {foodData.spots.length} food spots · Source details unverified</span></footer>
  </main>;
}
