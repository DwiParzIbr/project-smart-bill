"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface StepperProps {
  currentStep: number;
  steps: { id: number; title: string; shortTitle: string }[];
  onSelectStep?: (step: number) => void;
}

export function Stepper({ currentStep, steps, onSelectStep }: StepperProps) {
  return (
    <div className="w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 sticky top-16 z-20">
      {/* Mobile compact bar with 44px touch targets */}
      <div className="sm:hidden">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
          <span>
            Langkah {currentStep} dari {steps.length}
          </span>
          <span className="text-sky-600 dark:text-sky-400 font-bold">
            {steps[currentStep - 1]?.title}
          </span>
        </div>
        <div className="flex gap-1.5 mt-1">
          {steps.map((step) => {
            const isCompleted = step.id < currentStep;
            const isCurrent = step.id === currentStep;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onSelectStep && onSelectStep(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Ke langkah ${step.id}: ${step.title}`}
                className="flex-1 group py-3 flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <div
                  className={cn(
                    "w-full h-1.5 rounded-full transition-colors duration-200",
                    isCompleted
                      ? "bg-sky-600 dark:bg-sky-500"
                      : isCurrent
                      ? "bg-sky-500 dark:bg-sky-400 ring-2 ring-sky-200 dark:ring-sky-900"
                      : "bg-slate-200 dark:bg-slate-700"
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop / Tablet progress list */}
      <div className="hidden sm:flex items-center justify-between max-w-2xl mx-auto py-0.5">
        {steps.map((step, idx) => {
          const isCompleted = step.id < currentStep;
          const isCurrent = step.id === currentStep;

          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                onClick={() => onSelectStep && onSelectStep(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className="flex items-center gap-2 group cursor-pointer rounded-xl px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <div
                  className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors",
                    isCompleted
                      ? "bg-sky-600 text-white"
                      : isCurrent
                      ? "bg-sky-600 text-white ring-4 ring-sky-100 dark:ring-sky-900/60"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
                  )}
                >
                  {isCompleted ? <Check className="w-4 h-4" aria-hidden="true" /> : step.id}
                </div>
                <span
                  className={cn(
                    "text-xs font-medium transition-colors",
                    isCurrent
                      ? "text-sky-700 dark:text-sky-400 font-bold"
                      : isCompleted
                      ? "text-slate-700 dark:text-slate-200"
                      : "text-slate-400 dark:text-slate-500"
                  )}
                >
                  {step.shortTitle}
                </span>
              </button>
              {idx < steps.length - 1 && (
                <div
                  className={cn(
                    "flex-1 h-0.5 mx-2 transition-colors",
                    step.id < currentStep ? "bg-sky-500" : "bg-slate-200 dark:bg-slate-700"
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
