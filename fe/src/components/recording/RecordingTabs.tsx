import type { DetailTabKey } from "../../types/recording";

export type TabItem = { key: DetailTabKey; label: string };

type Props = {
  activeTab: DetailTabKey;
  onTabChange: (tab: DetailTabKey) => void;
  tabs: TabItem[];
};

export function RecordingTabs({ activeTab, onTabChange, tabs }: Props) {
  return (
    <nav className="rec-tabs" role="tablist" aria-label="Recording sections">
      <div className="rec-tabs-scroll">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`rec-tab ${activeTab === tab.key ? "active" : ""}`}
            onClick={() => onTabChange(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
