"use client";

import { useRef } from "react";
import { CircleMinus, Plus } from "lucide-react";
import type { Person, ReceiptData } from "@/types/receipt";
import { monograms, personLabel, personLetter } from "@/lib/utils";
import { Avatar, Screen } from "./ui";
import { ReceiptSide } from "./ReceiptSide";

interface PeopleScreenProps {
  receipt: ReceiptData;
  people: Person[];
  isBack: boolean;
  photo: React.ReactNode;
  onChange: (people: Person[]) => void;
  onBack: () => void;
  onContinue: () => void;
}

const MAX_PEOPLE = 12;

export function PeopleScreen({ receipt, people, isBack, photo, onChange, onBack, onContinue }: PeopleScreenProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const focusLast = useRef(false);
  const short = monograms(people);

  const add = () => {
    if (people.length >= MAX_PEOPLE) return;
    focusLast.current = true;
    onChange([...people, { id: `person-${crypto.randomUUID()}`, name: "" }]);
  };
  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const next = listRef.current?.querySelectorAll("input")[index + 1];
    if (next) next.focus();
    else if (people[index].name.trim()) add();
  };

  return (
    <Screen
      title="Kdo platí?"
      isBack={isBack}
      back={{ label: "Účtenky", onClick: onBack }}
      actions={photo}
      side={<ReceiptSide receipt={receipt} />}
      footer={<button type="button" onClick={onContinue} className="btn btn-blue">Pokračovat</button>}
    >
      <div className="group" style={{ "--inset": "68px" } as React.CSSProperties}>
        <ul ref={listRef}>
          {people.map((person, index) => (
            <li key={person.id}>
              <div className="row !pr-1">
                <Avatar text={short[index]} />
                <input
                  value={person.name}
                  onChange={(e) => onChange(people.map((p) => (p.id === person.id ? { ...p, name: e.target.value } : p)))}
                  onKeyDown={(e) => onKeyDown(e, index)}
                  ref={(el) => { if (el && focusLast.current && index === people.length - 1) { focusLast.current = false; el.focus(); } }}
                  placeholder={`Osoba ${personLetter(index)}`}
                  aria-label={`Jméno, osoba ${personLetter(index)}`}
                  maxLength={24}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  className="input"
                />
                {people.length > 1 && (
                  <button type="button" onClick={() => onChange(people.filter((p) => p.id !== person.id))} className="nav-btn !text-ink-2" aria-label={`Odebrat: ${personLabel(person.name, index)}`}>
                    <CircleMinus className="h-[22px] w-[22px]" strokeWidth={1.8} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {people.length < MAX_PEOPLE && (
          <button type="button" onClick={add} className="row text-tint before:absolute before:left-[68px] before:right-0 before:top-0 before:border-t before:border-line">
            <span className="grid h-10 w-10 flex-none place-items-center"><Plus className="h-6 w-6" strokeWidth={2} aria-hidden="true" /></span>
            Přidat člověka
          </button>
        )}
      </div>
    </Screen>
  );
}
