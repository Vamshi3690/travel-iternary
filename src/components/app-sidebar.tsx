"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import data from "@/data/hyderabad.json";
import foodData from "@/data/hyderabad-food.json";
import { HYDERABAD_STAYS } from "@/lib/plan-stack-data";

export type ExploreFilterState = {
  category: string;
  area: string;
  savedOnly: boolean;
};

type AppSidebarProps = {
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseDesktop: () => void;
  onCloseMobile: () => void;
  tripCount: number;
  savedCount: number;
  profileName: string;
  profileAvatar: string;
  exploreFilter: ExploreFilterState;
  onSelectExplore: (next: Partial<ExploreFilterState>) => void;
};

export function AppSidebar({
  desktopOpen,
  mobileOpen,
  onCloseDesktop,
  onCloseMobile,
  tripCount,
  savedCount,
  profileName,
  profileAvatar,
  exploreFilter,
  onSelectExplore,
}: AppSidebarProps) {
  const path = usePathname();
  const drawerRef = useRef<HTMLDialogElement>(null);

  const categories = useMemo(
    () => Array.from(new Set(data.places.map((place) => place.category))),
    [],
  );
  const areas = useMemo(
    () => Array.from(new Set(data.routingClusters.map((cluster) => cluster.Routing_Cluster))),
    [],
  );

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) dialog.showModal();
    if (!mobileOpen && dialog.open) dialog.close();
  }, [mobileOpen]);

  function handleExploreClick(next: Partial<ExploreFilterState>) {
    onSelectExplore({
      category: next.category ?? "All places",
      area: next.area ?? "All areas",
      savedOnly: next.savedOnly ?? false,
    });
    onCloseMobile();
  }

  function renderContent(isDrawer: boolean) {
    const onNav = isDrawer ? onCloseMobile : undefined;
    return (
      <>
        <div className="sidebar-top-row">
          <Link className="sidebar-city" href="/" onClick={onNav}>
            HYDERABAD <span>FIELD GUIDE</span>
          </Link>
          <button
            type="button"
            className="sidebar-close-btn"
            aria-label="Close sidebar"
            title="Close sidebar"
            onClick={isDrawer ? onCloseMobile : onCloseDesktop}
          >
            ×
          </button>
        </div>

        <div className="sidebar-scroll-body">
          <h3 className="sidebar-heading">Navigate</h3>
          <nav className="sidebar-nav" aria-label="Application navigation">
            <SidebarLink icon="⌂" label="Home" href="/" active={path === "/"} onClick={onNav} />
            <SidebarLink icon="▤" label="Your itinerary" count={tripCount} href="/plan" active={path === "/plan"} onClick={onNav} />
            <SidebarLink icon="🍜" label="Food & Cafés" count={foodData.spots.length} href="/food" active={path === "/food"} onClick={onNav} />
            <SidebarLink icon="🛏" label="Stays" count={HYDERABAD_STAYS.length} href="/stays" active={path === "/stays"} onClick={onNav} />
            <SidebarLink icon="🗺" label="H3 Area Map" href="/map" active={path === "/map"} onClick={onNav} />
            <SidebarLink icon="📖" label="Travelogues" href="/travelogues" active={path.startsWith("/travelogues")} onClick={onNav} />
          </nav>

          <h3 className="sidebar-heading">Explore</h3>
          <nav className="sidebar-nav" aria-label="Discover places">
            <button
              type="button"
              className={path === "/explore" && !exploreFilter.savedOnly && exploreFilter.category === "All places" && exploreFilter.area === "All areas" ? "sidebar-item active" : "sidebar-item"}
              onClick={() => handleExploreClick({ category: "All places", area: "All areas", savedOnly: false })}
            >
              <span className="sidebar-item-icon" aria-hidden="true">⌕</span>
              <span className="sidebar-item-label">All places</span>
              <span className="sidebar-count">{data.places.length}</span>
            </button>
            <button
              type="button"
              className={path === "/explore" && exploreFilter.savedOnly ? "sidebar-item active" : "sidebar-item"}
              onClick={() => handleExploreClick({ category: "All places", area: "All areas", savedOnly: true })}
            >
              <span className="sidebar-item-icon" aria-hidden="true">♡</span>
              <span className="sidebar-item-label">Saved places</span>
              <span className="sidebar-count">{savedCount}</span>
            </button>
          </nav>

          <h3 className="sidebar-heading">Categories</h3>
          <nav className="sidebar-nav" aria-label="Browse by category">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                className={path === "/explore" && exploreFilter.category === item ? "sidebar-item active" : "sidebar-item"}
                onClick={() => handleExploreClick({ category: item, area: "All areas", savedOnly: false })}
              >
                <span className="sidebar-item-icon" aria-hidden="true">◈</span>
                <span className="sidebar-item-label">{item}</span>
                <span className="sidebar-count">{data.places.filter((place) => place.category === item).length}</span>
              </button>
            ))}
          </nav>

          <h3 className="sidebar-heading">Areas</h3>
          <nav className="sidebar-nav area-nav" aria-label="Browse by area">
            {areas.map((item) => (
              <button
                key={item}
                type="button"
                className={path === "/explore" && exploreFilter.area === item ? "sidebar-item active" : "sidebar-item"}
                onClick={() => handleExploreClick({ category: "All places", area: item, savedOnly: false })}
              >
                <span className="sidebar-item-icon" aria-hidden="true">⌖</span>
                <span className="sidebar-item-label">{item}</span>
                <span className="sidebar-count">{data.places.filter((place) => place.cluster === item).length}</span>
              </button>
            ))}
          </nav>

          <Link className="sidebar-about" href="/#about" onClick={onNav}>
            <span aria-hidden="true">ⓘ</span> About this guide
          </Link>
        </div>

        <Link className="sidebar-profile" href="/profile" onClick={onNav}>
          <span className="sidebar-avatar" aria-hidden="true">
            {profileAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profileAvatar} alt="" />
            ) : (
              (profileName.trim()[0] || "T").toUpperCase()
            )}
          </span>
          <span>
            {profileName || "Traveler"}
            <small>My profile</small>
          </span>
        </Link>
      </>
    );
  }

  return (
    <>
      <aside
        className={desktopOpen ? "app-global-sidebar open" : "app-global-sidebar collapsed"}
        aria-label="Guide navigation"
        aria-hidden={!desktopOpen}
      >
        <div className="app-global-sidebar-inner">{renderContent(false)}</div>
      </aside>

      <dialog
        ref={drawerRef}
        className="guide-menu-dialog app-sidebar-drawer"
        aria-label="Guide navigation menu"
        onCancel={(event) => {
          event.preventDefault();
          onCloseMobile();
        }}
        onClose={onCloseMobile}
        onClick={(event) => {
          if (event.target === event.currentTarget) onCloseMobile();
        }}
      >
        <div className="app-sidebar-drawer-inner">{renderContent(true)}</div>
      </dialog>
    </>
  );
}

function SidebarLink({
  icon,
  label,
  count,
  href,
  active,
  onClick,
}: {
  icon: string;
  label: string;
  count?: number;
  href: "/" | "/plan" | "/food" | "/stays" | "/map" | "/travelogues";
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      className={active ? "sidebar-item sidebar-link active" : "sidebar-item sidebar-link"}
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
    >
      <span className="sidebar-item-icon" aria-hidden="true">{icon}</span>
      <span className="sidebar-item-label">{label}</span>
      {typeof count === "number" && <span className="sidebar-count">{count}</span>}
    </Link>
  );
}
