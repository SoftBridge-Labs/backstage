"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/backstage-icon";

export type QuickCreateClub = {
  id: string;
  slug?: string;
  name: string;
};

export default function QuickCreateMenu({
  manageableClubs,
}: {
  manageableClubs: QuickCreateClub[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectingClub, setSelectingClub] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setSelectingClub(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setSelectingClub(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleNewClub() {
    setOpen(false);
    setSelectingClub(false);
    router.push("/communities/new");
  }

  function handleNewEvent() {
    if (manageableClubs.length === 1) {
      const club = manageableClubs[0];
      setOpen(false);
      setSelectingClub(false);
      router.push(
        `/community/${encodeURIComponent(club.slug || club.id)}/events/new`,
      );
      return;
    }
    setSelectingClub(true);
  }

  function handleSelectClub(club: QuickCreateClub) {
    setOpen(false);
    setSelectingClub(false);
    router.push(
      `/community/${encodeURIComponent(club.slug || club.id)}/events/new`,
    );
  }

  return (
    <div className="quick-create-wrapper" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Create a club or event"
        className={`quick-create-trigger ${open ? "is-open" : ""}`}
        onClick={() => {
          setOpen((prev) => {
            if (prev) setSelectingClub(false);
            return !prev;
          });
        }}
        title="Create a club or event"
        type="button"
      >
        <Icon name="plus" size={18} />
        <span className="quick-create-label">Create</span>
      </button>

      {open && (
        <div
          aria-label="Quick create menu"
          className="quick-create-popover"
          role="menu"
        >
          {!selectingClub ? (
            <>
              <button
                className="quick-create-item"
                onClick={handleNewClub}
                role="menuitem"
                type="button"
              >
                <span className="quick-create-item-icon" aria-hidden="true">
                  <Icon name="users" size={15} />
                </span>
                <span>New club</span>
              </button>
              <button
                className="quick-create-item"
                onClick={handleNewEvent}
                role="menuitem"
                type="button"
              >
                <span className="quick-create-item-icon" aria-hidden="true">
                  <Icon name="calendar" size={15} />
                </span>
                <span>New event</span>
              </button>
            </>
          ) : (
            <div className="quick-create-club-picker">
              <div className="quick-create-picker-header">
                <button
                  aria-label="Back to create options"
                  className="quick-create-back"
                  onClick={() => setSelectingClub(false)}
                  type="button"
                >
                  <Icon name="chevron-left" size={14} />
                </button>
                <span>Select a club</span>
              </div>
              {manageableClubs.length > 0 ? (
                <div className="quick-create-club-list">
                  {manageableClubs.map((club) => (
                    <button
                      className="quick-create-item"
                      key={club.id}
                      onClick={() => handleSelectClub(club)}
                      role="menuitem"
                      type="button"
                    >
                      <span className="quick-create-club-name">{club.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="quick-create-empty">
                  <p>Start a club first to create an event.</p>
                  <button
                    className="quick-create-item"
                    onClick={handleNewClub}
                    type="button"
                  >
                    <span>New club</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
