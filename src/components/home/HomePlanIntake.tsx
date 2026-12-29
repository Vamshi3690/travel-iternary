"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import {
  addDaysIso,
  formatShortDateWithDay,
  inclusiveDayCount,
  PLAN_CITIES,
  writePlanIntake,
  type PlanCityOption,
  type PlanStayOption,
} from "@/lib/plan-stack-data";
import { StepDestination } from "@/components/plan/StepDestination";
import { StepCalendarAndStay } from "@/components/plan/StepCalendarAndStay";

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function HomePlanIntake() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedCity, setSelectedCity] = useState<PlanCityOption | null>(null);
  const [startDate, setStartDate] = useState<string>(() => todayIso());
  const [endDate, setEndDate] = useState<string>(() => addDaysIso(todayIso(), 2));
  const [selectedStay, setSelectedStay] = useState<PlanStayOption | null>(null);

  const effectiveCity = selectedCity ?? PLAN_CITIES[0];
  const dayCount = inclusiveDayCount(startDate, endDate);

  function handleSelectCity(city: PlanCityOption) {
    setSelectedCity(city);
    setEndDate(addDaysIso(startDate, Math.max(1, city.recommendedDays) - 1));
    setStep(2);
  }

  function handleComplete() {
    writePlanIntake({
      cityId: effectiveCity.id,
      startDate,
      endDate,
      stay: selectedStay,
      completedAt: Date.now(),
    });
    // Notify TravelExperience (if mounted) so dates/stays sync immediately before navigating.
    window.dispatchEvent(
      new CustomEvent("wayfound:plan-intake", {
        detail: {
          cityId: effectiveCity.id,
          startDate,
          endDate,
          dayCount,
          stay: selectedStay,
        },
      }),
    );
    router.push("/plan?step=3" as Route);
  }

  return (
    <section className="home-intake-band" aria-label="Start planning your trip">
      <div className="ps-pill-bar">
        <button
          type="button"
          className={step === 1 ? "ps-summary-pill active" : "ps-summary-pill done"}
          onClick={() => setStep(1)}
        >
          <span className="ps-step-num mono-metric">1</span>
          <span className="ps-step-text">
            {selectedCity ? `${selectedCity.countryFlag} ${selectedCity.name}` : "Choose destination"}
          </span>
          {step === 2 && <small>Edit</small>}
        </button>

        <button
          type="button"
          className={step === 2 ? "ps-summary-pill active" : "ps-summary-pill"}
          onClick={() => {
            if (!selectedCity) setSelectedCity(PLAN_CITIES[0]);
            setStep(2);
          }}
        >
          <span className="ps-step-num mono-metric">2</span>
          <span className="ps-step-text mono-metric">
            {step === 2
              ? `${formatShortDateWithDay(startDate)} – ${formatShortDateWithDay(endDate)} (${dayCount}d)`
              : "Pick dates & stay"}
          </span>
        </button>
      </div>

      {step === 1 && (
        <StepDestination
          selectedCity={selectedCity}
          onSelectCity={handleSelectCity}
        />
      )}

      {step === 2 && (
        <StepCalendarAndStay
          cityName={effectiveCity.name}
          startDate={startDate}
          endDate={endDate}
          selectedStay={selectedStay}
          continueLabel="Continue to Plan →"
          onChangeDates={(nextStart, nextEnd) => {
            setStartDate(nextStart);
            setEndDate(nextEnd);
          }}
          onChangeStay={setSelectedStay}
          onContinue={handleComplete}
        />
      )}
    </section>
  );
}
