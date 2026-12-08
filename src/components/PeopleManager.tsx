"use client";

import { Plus, X } from "lucide-react";
import type { Person } from "@/types/receipt";
import { personLetter } from "@/lib/utils";
import { StepFooter } from "./StepFooter";

interface PeopleManagerProps {
  people: Person[];
  onUpdatePeople: (people: Person[]) => void;
  onContinue: () => void;
}

const MAX_PEOPLE = 12;

export function PeopleManager({ people, onUpdatePeople, onContinue }: PeopleManagerProps) {
  const rename = (id: string, name: string) => onUpdatePeople(people.map((p) => (p.id === id ? { ...p, name } : p)));
  const add = () => people.length < MAX_PEOPLE && onUpdatePeople([...people, { id: `person-${crypto.randomUUID()}`, name: "" }]);
  const remove = (id: string) => people.length > 1 && onUpdatePeople(people.filter((p) => p.id !== id));

  return (
    <>
      <section className="tape print-in" aria-labelledby="people-title">
        <h2 id="people-title" className="wide text-2xl font-extrabold leading-tight sm:text-3xl">Kdo platí?</h2>
        <p className="mt-2 text-sm text-ink-soft">Jména jsou nepovinná. Bez nich zůstanou písmena.</p>

        <ul className="mt-6 space-y-1">
          {people.map((person, index) => (
            <li key={person.id} className="flex items-center gap-3">
              <span className="num grid h-9 w-9 shrink-0 place-items-center border-[1.5px] border-ink text-sm font-semibold" aria-hidden="true">
                {personLetter(index)}
              </span>
              <label className="sr-only" htmlFor={`name-${person.id}`}>Jméno osoby {personLetter(index)}</label>
              <input
                id={`name-${person.id}`}
                value={person.name}
                onChange={(e) => rename(person.id, e.target.value)}
                placeholder={`Osoba ${personLetter(index)}`}
                maxLength={24}
                autoComplete="off"
                enterKeyHint="next"
                className="field"
              />
              <button
                type="button"
                onClick={() => remove(person.id)}
                disabled={people.length <= 1}
                className="icon-btn shrink-0 disabled:invisible"
                aria-label={`Odebrat osobu ${personLetter(index)}`}
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>

        <button type="button" onClick={add} disabled={people.length >= MAX_PEOPLE} className="btn-line mt-6 w-full">
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> Přidat osobu
        </button>
      </section>

      <StepFooter status={<>{people.length} {people.length === 1 ? "osoba" : people.length < 5 ? "osoby" : "osob"}</>}>
        <button type="button" onClick={onContinue} className="btn-paper">Rozdělit položky</button>
      </StepFooter>
    </>
  );
}
