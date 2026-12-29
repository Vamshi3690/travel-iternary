"use client";

import { useEffect, useState } from "react";
import { buildStayAnchoredItineraryAction } from "@/server/actions/itinerary.actions";
import {
  addDaysIso,
  formatShortDateWithDay,
  inclusiveDayCount,
  PLAN_CITIES,
  readPlanIntake,
  writePlanIntake,
  type PlanCityOption,
  type PlanPresetTemplate,
  type PlanStayOption,
} from "@/lib/plan-stack-data";
import type { TravelProfile, TripStay, TripStop } from "@/lib/travel-profile";
import { StepDestination } from "@/components/plan/StepDestination";
import { StepCalendarAndStay } from "@/components/plan/StepCalendarAndStay";
import { StepPlanningMode } from "@/components/plan/StepPlanningMode";
import { ItineraryWorkspace } from "@/components/plan/ItineraryWorkspace";

type Props = {
  stops: TripStop[];
  setStops: React.Dispatch<React.SetStateAction<TripStop[]>>;
  stays: TripStay[];
  setStays: React.Dispatch<React.SetStateAction<TripStay[]>>;
  startDate: string;
  setStartDate: (val: string) => void;
  dayCount: number;
  setDayCount: (val: number) => void;
  activeDay: number;
  setActiveDay: (val: number) => void;
  profile: TravelProfile;
  message: string;
  setMessage: (val: string) => void;
  saveTrip: () => void;
  addToTrip: (placeId: string, day: number) => void;
  moveStop: (placeId: string, targetDay: number, beforeId?: string) => void;
  removeStop: (placeId: string) => void;
  groupByArea: () => void;
};

type StepNumber = 1 | 2 | 3 | 4;

export function PlanStackWizard(props: Props) {
  const {
    stops,
    setStops,
    stays,
    setStays,
    startDate,
    setStartDate,
    dayCount,
    setDayCount,
    setActiveDay,
    profile,
    setMessage,
  } = props;

  // If the traveler already has stops saved on device, open straight to Step 4 with compact editable pills above.
  const [activeStep, setActiveStep] = useState<StepNumber>(stops.length > 0 ? 4 : 1);
  const [selectedCity, setSelectedCity] = useState<PlanCityOption>(PLAN_CITIES[0]);
  const [endDate, setEndDate] = useState<string>(() => addDaysIso(startDate, Math.max(0, dayCount - 1)));
  const [selectedStay, setSelectedStay] = useState<PlanStayOption | null>(() =>
    stays[0]
      ? {
          id: stays[0].id,
          name: stays[0].name,
          area: stays[0].area,
          tier: "Boutique",
          lat: 17.4156,
          lng: 78.448,
          priceHint: "Pinned",
        }
      : null,
  );
  const [planLabel, setPlanLabel] = useState<string>(stops.length > 0 ? "Saved itinerary" : "");
  const [isBuilding, setIsBuilding] = useState(false);

  const effectiveDays = inclusiveDayCount(startDate, endDate);

  // Sync Home intake (Step 1 & Step 2) when arriving at /plan?step=3 or loading saved intake.
  useEffect(() => {
    const intake = readPlanIntake();
    const params = new URLSearchParams(window.location.search);
    const requestedStep = params.get("step");

    if (intake) {
      const matchedCity = PLAN_CITIES.find((c) => c.id === intake.cityId);
      if (matchedCity) setSelectedCity(matchedCity);
      setStartDate(intake.startDate);
      setEndDate(intake.endDate);
      setDayCount(inclusiveDayCount(intake.startDate, intake.endDate));
      setSelectedStay(intake.stay);
      if (intake.stay) {
        setStays([{ id: intake.stay.id, name: intake.stay.name, area: intake.stay.area }]);
      }
    }

    if (requestedStep === "3") {
      setActiveStep(3);
    } else if (requestedStep === "1") {
      setActiveStep(1);
    } else if (requestedStep === "2") {
      setActiveStep(2);
    } else if (requestedStep === "4" && stops.length > 0) {
      setActiveStep(4);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelectCity(city: PlanCityOption) {
    setSelectedCity(city);
    writePlanIntake({ cityId: city.id, startDate, endDate, stay: selectedStay, completedAt: Date.now() });
    setActiveStep(2);
  }

  function handleChangeDates(nextStart: string, nextEnd: string) {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    const count = inclusiveDayCount(nextStart, nextEnd);
    setDayCount(count);
    setActiveDay(1);
    writePlanIntake({ cityId: selectedCity.id, startDate: nextStart, endDate: nextEnd, stay: selectedStay, completedAt: Date.now() });
  }

  function handleChangeStay(stay: PlanStayOption | null) {
    setSelectedStay(stay);
    if (stay) {
      setStays([{ id: stay.id, name: stay.name, area: stay.area }]);
    } else {
      setStays([]);
    }
    writePlanIntake({ cityId: selectedCity.id, startDate, endDate, stay, completedAt: Date.now() });
  }

  async function runOptimization(params: {
    mode: "collected" | "auto" | "template";
    collectedEntityIds?: string[];
    templateStops?: TripStop[];
    label: string;
    pacingOverride?: TravelProfile["pacing"];
    personaOverride?: TravelProfile["foodPersona"];
  }) {
    setIsBuilding(true);
    try {
      const result = await buildStayAnchoredItineraryAction({
        cityId: selectedCity.id,
        startDate,
        endDate,
        stayCoords: selectedStay ? { lat: selectedStay.lat, lng: selectedStay.lng } : null,
        collectedEntityIds: params.collectedEntityIds,
        mode: params.mode,
        foodPersona: params.personaOverride ?? profile.foodPersona,
        dietaryPreferences: profile.dietary,
        pacing: params.pacingOverride ?? profile.pacing,
        templateStops: params.templateStops,
      });
      setStops(result.stops);
      setDayCount(result.dayCount);
      setActiveDay(1);
      setPlanLabel(`${params.label} · ${result.stops.length} stops`);
      setMessage(result.summary);
      setActiveStep(4);
    } catch {
      // Fallback: apply template stops directly so user is never stuck offline.
      if (params.templateStops?.length) {
        setStops(params.templateStops.filter((s) => s.day <= effectiveDays));
        setPlanLabel(`${params.label} · ${params.templateStops.length} stops`);
        setMessage(`Loaded "${params.label}" anchored to ${selectedStay?.name ?? selectedCity.name}.`);
        setActiveStep(4);
      } else {
        setMessage("Could not optimize right now — try again or pick a preset plan.");
      }
    } finally {
      setIsBuilding(false);
    }
  }

  function handleOptimizeCollected(collectedIds: string[]) {
    void runOptimization({
      mode: "collected",
      collectedEntityIds: collectedIds,
      label: "Custom H3 Route",
    });
  }

  function handleSelectTemplate(template: PlanPresetTemplate, kind: "auto" | "template") {
    void runOptimization({
      mode: kind,
      templateStops: template.stops,
      label: template.title,
      pacingOverride: template.pacing,
      personaOverride: template.persona,
    });
  }

  const staySummary = selectedStay ? `🛏️ ${selectedStay.name}` : "No stay pinned";
  const dateSummary = `${formatShortDateWithDay(startDate)} – ${formatShortDateWithDay(endDate)} (${effectiveDays}d)`;

  return (
    <section className="ps-stack" aria-label="4-step trip planning flow">
      {/* Collapsible Summary Pills for Instant Jump-Back Editing */}
      <nav className="ps-pill-bar" aria-label="Planning steps">
        <button
          type="button"
          className={activeStep === 1 ? "ps-summary-pill active" : "ps-summary-pill done"}
          onClick={() => setActiveStep(1)}
        >
          <span className="ps-step-num mono-metric">1</span>
          <span className="ps-step-text">
            {selectedCity.countryFlag} {selectedCity.name}
          </span>
          <small>Edit</small>
        </button>

        <button
          type="button"
          className={activeStep === 2 ? "ps-summary-pill active" : activeStep > 2 ? "ps-summary-pill done" : "ps-summary-pill"}
          onClick={() => setActiveStep(2)}
        >
          <span className="ps-step-num mono-metric">2</span>
          <span className="ps-step-text mono-metric">
            {dateSummary} · {staySummary}
          </span>
          {activeStep > 2 && <small>Edit</small>}
        </button>

        <button
          type="button"
          className={activeStep === 3 ? "ps-summary-pill active" : activeStep > 3 ? "ps-summary-pill done" : "ps-summary-pill"}
          onClick={() => setActiveStep(3)}
        >
          <span className="ps-step-num mono-metric">3</span>
          <span className="ps-step-text">
            {planLabel || "Pick places or preset plan"}
          </span>
          {activeStep > 3 && <small>Change</small>}
        </button>

        <button
          type="button"
          className={activeStep === 4 ? "ps-summary-pill active" : stops.length > 0 ? "ps-summary-pill done" : "ps-summary-pill"}
          onClick={() => setActiveStep(4)}
          disabled={stops.length === 0 && activeStep < 4}
        >
          <span className="ps-step-num mono-metric">4</span>
          <span className="ps-step-text">Itinerary &amp; Map</span>
        </button>
      </nav>

      {/* Active Progressive Step Panel */}
      {activeStep === 1 && (
        <StepDestination
          selectedCity={selectedCity}
          onSelectCity={handleSelectCity}
        />
      )}

      {activeStep === 2 && (
        <StepCalendarAndStay
          cityName={selectedCity.name}
          startDate={startDate}
          endDate={endDate}
          selectedStay={selectedStay}
          onChangeDates={handleChangeDates}
          onChangeStay={handleChangeStay}
          onContinue={() => setActiveStep(3)}
        />
      )}

      {activeStep === 3 && (
        <StepPlanningMode
          city={selectedCity}
          dayCount={effectiveDays}
          selectedStay={selectedStay}
          profile={profile}
          isBuilding={isBuilding}
          onOptimizeCollected={handleOptimizeCollected}
          onSelectTemplate={handleSelectTemplate}
        />
      )}

      {activeStep === 4 && (
        <ItineraryWorkspace
          {...props}
          stayCoords={selectedStay ? { lat: selectedStay.lat, lng: selectedStay.lng } : null}
          cityLabel={selectedCity.name}
          setStartDate={(nextStart) => {
            setStartDate(nextStart);
            setEndDate(addDaysIso(nextStart, Math.max(0, dayCount - 1)));
          }}
          setDayCount={(nextCount) => {
            setDayCount(nextCount);
            setEndDate(addDaysIso(startDate, Math.max(0, nextCount - 1)));
          }}
        />
      )}
    </section>
  );
}
