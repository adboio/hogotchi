"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import posthog from "posthog-js";

type HogMood = "happy" | "hungry" | "sleepy" | "playful" | "grumpy";
type HogAction = "idle" | "eating" | "sleeping" | "playing" | "petting" | "brushing";

interface HogStats {
  hunger: number;
  happiness: number;
  energy: number;
  spikiness: number;
}

interface InventoryItem {
  id: string;
  name: string;
  icon: string;
  count: number;
  effect: keyof HogStats;
  power: number;
  price: number;
}

interface Achievement {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
}

const INITIAL_STATS: HogStats = {
  hunger: 70,
  happiness: 80,
  energy: 60,
  spikiness: 50,
};

const INITIAL_INVENTORY: InventoryItem[] = [
  { id: "worm", name: "WORM", icon: "~", count: 5, effect: "hunger", power: 20, price: 10 },
  { id: "berry", name: "BERRY", icon: "o", count: 3, effect: "hunger", power: 15, price: 5 },
  { id: "leaf", name: "LEAF", icon: "*", count: 2, effect: "energy", power: 25, price: 15 },
  { id: "hat", name: "HAT", icon: "^", count: 1, effect: "happiness", power: 30, price: 25 },
];

const SHOP_ITEMS: Omit<InventoryItem, "count">[] = [
  { id: "worm", name: "WORM", icon: "~", effect: "hunger", power: 20, price: 10 },
  { id: "berry", name: "BERRY", icon: "o", effect: "hunger", power: 15, price: 5 },
  { id: "leaf", name: "LEAF", icon: "*", effect: "energy", power: 25, price: 15 },
  { id: "hat", name: "HAT", icon: "^", effect: "happiness", power: 30, price: 25 },
  { id: "cricket", name: "CRICKET", icon: "%", effect: "hunger", power: 35, price: 30 },
  { id: "blanket", name: "BLANKET", icon: "#", effect: "energy", power: 40, price: 35 },
];

function getMood(stats: HogStats): HogMood {
  if (stats.energy < 20) return "sleepy";
  if (stats.hunger < 30) return "hungry";
  if (stats.happiness < 30) return "grumpy";
  if (stats.happiness > 70 && stats.energy > 50) return "playful";
  return "happy";
}

function getAnimationClass(mood: HogMood, isActing: boolean): string {
  if (isActing) return "animate-bounce-hog";
  if (mood === "sleepy") return "animate-sleep";
  if (mood === "playful" || mood === "happy") return "animate-happy";
  return "";
}

function getHogSprite(action: HogAction): string {
  // Only switch on deliberate actions, not mood
  if (action === "eating") return "/eating.png";
  if (action === "sleeping") return "/sleeping.png";
  if (action === "playing") return "/runner.png";
  if (action === "petting") return "/meditating.png";
  if (action === "brushing") return "/hog-blushing.png";

  // Default
  return "/hog-blushing.png";
}

// ============ COMPONENTS ============

function SegmentedBar({ value, maxSegments = 10, label }: { value: number; maxSegments?: number; label: string }) {
  const filledSegments = Math.round((value / 100) * maxSegments);

  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] w-16 text-lcd-dark uppercase">{label}</span>
      <div className="flex gap-[3px]">
        {Array.from({ length: maxSegments }).map((_, i) => (
          <div
            key={i}
            className="w-3 h-5 border-2 border-lcd-dark"
            style={{
              backgroundColor: i < filledSegments ? "var(--lcd-dark)" : "transparent",
            }}
          />
        ))}
      </div>
      <span className="text-[10px] text-lcd-dark w-8 text-right">{value}%</span>
    </div>
  );
}

function RetroButton({
  onClick,
  disabled,
  children,
  size = "md",
  id,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  id?: string;
}) {
  const sizes = {
    sm: "px-2 py-1 text-[8px]",
    md: "px-4 py-2 text-[10px]",
    lg: "px-6 py-3 text-[12px]",
  };

  return (
    <button
      id={id}
      onClick={onClick}
      disabled={disabled}
      className={`retro-btn ${sizes[size]} uppercase font-bold tracking-wider`}
    >
      {children}
    </button>
  );
}

function IconButton({ onClick, children, id }: { onClick: () => void; children: React.ReactNode; id?: string }) {
  return (
    <button
      id={id}
      onClick={onClick}
      className="w-8 h-8 flex items-center justify-center border-2 border-lcd-dark bg-lcd-bg text-lcd-dark hover:bg-lcd-light transition-colors text-sm"
    >
      {children}
    </button>
  );
}

function Modal({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative bg-lcd-bg border-4 border-lcd-dark p-4 max-w-md w-full max-h-[80vh] overflow-auto">
        <div className="flex justify-between items-center mb-4 pb-2 border-b-2 border-lcd-dark">
          <h2 className="text-[12px] font-bold text-lcd-dark uppercase">{title}</h2>
          <button
            onClick={onClose}
            className="w-6 h-6 flex items-center justify-center border-2 border-lcd-dark text-lcd-dark hover:bg-lcd-dark hover:text-lcd-bg text-[10px]"
          >
            X
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Drawer({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />
      {/* Drawer */}
      <div
        className={`fixed top-0 right-0 z-50 h-full w-72 bg-lcd-bg border-l-4 border-lcd-dark transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="p-4 h-full flex flex-col">
          <div className="flex justify-between items-center mb-4 pb-2 border-b-2 border-lcd-dark">
            <h2 className="text-[12px] font-bold text-lcd-dark uppercase">{title}</h2>
            <button
              onClick={onClose}
              className="w-6 h-6 flex items-center justify-center border-2 border-lcd-dark text-lcd-dark hover:bg-lcd-dark hover:text-lcd-bg text-[10px]"
            >
              X
            </button>
          </div>
          <div className="flex-1 overflow-auto">{children}</div>
        </div>
      </div>
    </>
  );
}

function Notification({ message, isVisible }: { message: string; isVisible: boolean }) {
  return (
    <div
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-lcd-dark text-lcd-bg px-4 py-2 border-2 border-lcd-bg transition-all ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-4 pointer-events-none"
      }`}
    >
      <span className="text-[10px] uppercase">{message}</span>
    </div>
  );
}

function InventorySlot({
  item,
  onUse,
  selected,
  onSelect,
}: {
  item: InventoryItem;
  onUse: () => void;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      onClick={onSelect}
      onDoubleClick={onUse}
      disabled={item.count === 0}
      className={`
        w-14 h-14 flex flex-col items-center justify-center
        border-2 border-lcd-dark text-lcd-dark
        ${selected ? "bg-lcd-dark text-lcd-bg" : "bg-lcd-bg hover:bg-lcd-light"}
        ${item.count === 0 ? "opacity-30" : ""}
        transition-colors
      `}
    >
      <span className="text-xl font-bold">{item.icon}</span>
      <span className="text-[8px]">x{item.count}</span>
    </button>
  );
}

function ShopItem({
  item,
  onBuy,
  canAfford,
}: {
  item: Omit<InventoryItem, "count">;
  onBuy: () => void;
  canAfford: boolean;
}) {
  return (
    <div className="flex items-center justify-between p-2 border-2 border-lcd-dark mb-2">
      <div className="flex items-center gap-3">
        <span className="text-2xl text-lcd-dark">{item.icon}</span>
        <div>
          <div className="text-[10px] font-bold text-lcd-dark">{item.name}</div>
          <div className="text-[8px] text-lcd-mid">+{item.power} {item.effect.toUpperCase()}</div>
        </div>
      </div>
      <RetroButton onClick={onBuy} disabled={!canAfford} size="sm">
        ${item.price}
      </RetroButton>
    </div>
  );
}

function AchievementItem({ achievement }: { achievement: Achievement }) {
  return (
    <div
      className={`flex items-center gap-3 p-2 border-2 border-lcd-dark mb-2 ${
        achievement.unlocked ? "bg-lcd-light" : "opacity-50"
      }`}
    >
      <span className="text-xl">{achievement.unlocked ? "★" : "☆"}</span>
      <div>
        <div className="text-[10px] font-bold text-lcd-dark">{achievement.name}</div>
        <div className="text-[8px] text-lcd-mid">{achievement.description}</div>
      </div>
    </div>
  );
}

// Hidden error component for testing PostHog source maps
function ErrorTrigger({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error("Test error for PostHog source map verification - triggered from ErrorTrigger component");
  }
  return null;
}

// ============ MAIN COMPONENT ============

export default function Hogotchi() {
  const [stats, setStats] = useState<HogStats>(INITIAL_STATS);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [isActing, setIsActing] = useState(false);
  const [currentAction, setCurrentAction] = useState<HogAction>("idle");
  const [message, setMessage] = useState<string>("HELLO!");
  const [hogName, setHogName] = useState("MAX");
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [age, setAge] = useState(0);
  const [coins, setCoins] = useState(100);
  const [totalFeeds, setTotalFeeds] = useState(0);
  const [totalPets, setTotalPets] = useState(0);
  const [totalBrushes, setTotalBrushes] = useState(0);

  // Modal/Drawer states
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoSave, setAutoSave] = useState(true);

  // Hidden error trigger for testing PostHog source maps
  const [triggerError, setTriggerError] = useState(false);
  const [clickCount, setClickCount] = useState(0);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const mood = getMood(stats);

  const achievements: Achievement[] = [
    { id: "first-feed", name: "FIRST BITE", description: "Feed your hog for the first time", unlocked: totalFeeds > 0 },
    { id: "well-fed", name: "WELL FED", description: "Feed your hog 10 times", unlocked: totalFeeds >= 10 },
    { id: "best-friend", name: "BEST FRIEND", description: "Pet your hog 10 times", unlocked: totalPets >= 10 },
    { id: "silky", name: "SILKY", description: "Brush your hog 8 times", unlocked: totalBrushes >= 8 },
    { id: "survivor", name: "SURVIVOR", description: "Keep your hog alive for 5 minutes", unlocked: age >= 10 },
    { id: "rich-hog", name: "RICH HOG", description: "Collect 200 coins", unlocked: coins >= 200 },
    { id: "max-spiky", name: "SPIKY BOI", description: "Reach 100% spikiness", unlocked: stats.spikiness >= 100 },
  ];

  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 2000);
  }, []);

  // Hidden triple-click handler to trigger test error
  const handleSecretClick = useCallback(() => {
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }
    const newCount = clickCount + 1;
    setClickCount(newCount);

    if (newCount >= 3) {
      setClickCount(0);
      setTriggerError(true);
    } else {
      clickTimeoutRef.current = setTimeout(() => setClickCount(0), 500);
    }
  }, [clickCount]);

  const showMessage = useCallback((msg: string) => {
    setMessage(msg);
  }, []);

  const triggerAction = useCallback((action: HogAction = "idle") => {
    setIsActing(true);
    setCurrentAction(action);
    setTimeout(() => {
      setIsActing(false);
      setCurrentAction("idle");
    }, 1500);
  }, []);

  const updateStat = useCallback((stat: keyof HogStats, delta: number) => {
    setStats((prev) => ({
      ...prev,
      [stat]: Math.max(0, Math.min(100, prev[stat] + delta)),
    }));
  }, []);

  const handleFeed = useCallback(() => {
    triggerAction("eating");
    updateStat("hunger", 15);
    updateStat("happiness", 5);
    setTotalFeeds((p) => p + 1);
    setCoins((c) => c + 2);
    showMessage("YUM YUM!");
    showNotification("+2 COINS");

    posthog.capture("hog_fed", {
      hog_name: hogName,
      hunger_after: Math.min(100, stats.hunger + 15),
      happiness_after: Math.min(100, stats.happiness + 5),
      total_feeds: totalFeeds + 1,
      coins_earned: 2,
    });
  }, [triggerAction, updateStat, showMessage, showNotification, hogName, stats.hunger, stats.happiness, totalFeeds]);

  const handlePet = useCallback(() => {
    triggerAction("petting");
    updateStat("happiness", 20);
    updateStat("spikiness", -10);
    setTotalPets((p) => p + 1);
    setCoins((c) => c + 1);
    showMessage("*PURRS*");
    showNotification("+1 COIN");

    posthog.capture("hog_petted", {
      hog_name: hogName,
      happiness_after: Math.min(100, stats.happiness + 20),
      spikiness_after: Math.max(0, stats.spikiness - 10),
      total_pets: totalPets + 1,
      coins_earned: 1,
    });
  }, [triggerAction, updateStat, showMessage, showNotification, hogName, stats.happiness, stats.spikiness, totalPets]);

  const handleBrush = useCallback(() => {
    triggerAction("brushing");
    updateStat("spikiness", -18);
    updateStat("happiness", 12);
    setTotalBrushes((p) => p + 1);
    setCoins((c) => c + 1);
    showMessage("SO SMOOTH!");
    showNotification("+1 COIN");

    posthog.capture("hog_brushed", {
      hog_name: hogName,
      happiness_after: Math.min(100, stats.happiness + 12),
      spikiness_after: Math.max(0, stats.spikiness - 18),
      total_brushes: totalBrushes + 1,
      coins_earned: 1,
    });
  }, [triggerAction, updateStat, showMessage, showNotification, hogName, stats.happiness, stats.spikiness, totalBrushes]);

  const handlePlay = useCallback(() => {
    if (stats.energy < 20) {
      showMessage("TOO TIRED...");
      return;
    }
    triggerAction("playing");
    updateStat("happiness", 25);
    updateStat("energy", -20);
    updateStat("hunger", -10);
    setCoins((c) => c + 5);
    showMessage("WHEEE!");
    showNotification("+5 COINS");

    posthog.capture("hog_played", {
      hog_name: hogName,
      happiness_after: Math.min(100, stats.happiness + 25),
      energy_after: Math.max(0, stats.energy - 20),
      hunger_after: Math.max(0, stats.hunger - 10),
      coins_earned: 5,
    });
  }, [stats.energy, stats.happiness, stats.hunger, triggerAction, updateStat, showMessage, showNotification, hogName]);

  const handleSleep = useCallback(() => {
    triggerAction("sleeping");
    updateStat("energy", 30);
    updateStat("hunger", -5);
    showMessage("ZZZ...");

    posthog.capture("hog_slept", {
      hog_name: hogName,
      energy_after: Math.min(100, stats.energy + 30),
      hunger_after: Math.max(0, stats.hunger - 5),
    });
  }, [triggerAction, updateStat, showMessage, hogName, stats.energy, stats.hunger]);

  const handleUseItem = useCallback(() => {
    if (!selectedItem) return;
    const item = inventory.find((i) => i.id === selectedItem);
    if (!item || item.count <= 0) return;

    // Pick action based on item effect
    const actionMap: Record<string, HogAction> = {
      hunger: "eating",
      energy: "sleeping",
      happiness: "petting",
    };
    triggerAction(actionMap[item.effect] || "idle");
    updateStat(item.effect, item.power);
    setInventory((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, count: i.count - 1 } : i))
    );
    showMessage(`USED ${item.name}!`);
    setSelectedItem(null);

    posthog.capture("item_used", {
      hog_name: hogName,
      item_id: item.id,
      item_name: item.name,
      item_effect: item.effect,
      item_power: item.power,
      items_remaining: item.count - 1,
    });
  }, [selectedItem, inventory, triggerAction, updateStat, showMessage, hogName]);

  const handleBuyItem = useCallback(
    (shopItem: Omit<InventoryItem, "count">) => {
      if (coins < shopItem.price) return;

      setCoins((c) => c - shopItem.price);
      setInventory((prev) => {
        const existing = prev.find((i) => i.id === shopItem.id);
        if (existing) {
          return prev.map((i) => (i.id === shopItem.id ? { ...i, count: i.count + 1 } : i));
        }
        return [...prev, { ...shopItem, count: 1 }];
      });
      showNotification(`BOUGHT ${shopItem.name}!`);

      posthog.capture("item_purchased", {
        item_id: shopItem.id,
        item_name: shopItem.name,
        item_price: shopItem.price,
        item_effect: shopItem.effect,
        item_power: shopItem.power,
        coins_before: coins,
        coins_after: coins - shopItem.price,
      });
    },
    [coins, showNotification]
  );

  // Passive stat decay
  useEffect(() => {
    const interval = setInterval(() => {
      setStats((prev) => ({
        hunger: Math.max(0, prev.hunger - 2),
        happiness: Math.max(0, prev.happiness - 1),
        energy: Math.max(0, prev.energy - 1),
        spikiness: Math.min(100, prev.spikiness + 1),
      }));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Age counter & passive coins
  useEffect(() => {
    const interval = setInterval(() => {
      setAge((a) => a + 1);
      setCoins((c) => c + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Update message based on mood
  useEffect(() => {
    const moodMessages: Record<HogMood, string> = {
      happy: "FEELING GOOD!",
      hungry: "NEED FOOD...",
      sleepy: "SO TIRED...",
      playful: "LETS PLAY!",
      grumpy: "HMPH!",
    };
    const timer = setTimeout(() => {
      setMessage(moodMessages[mood]);
    }, 3000);
    return () => clearTimeout(timer);
  }, [mood, isActing]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Notification message={notification || ""} isVisible={!!notification} />

      {/* Shop Drawer */}
      <Drawer isOpen={isShopOpen} onClose={() => setIsShopOpen(false)} title="SHOP">
        <div className="mb-4 p-2 border-2 border-lcd-dark bg-lcd-light">
          <span className="text-[10px] text-lcd-dark">YOUR COINS: </span>
          <span className="text-[12px] font-bold text-lcd-dark">${coins}</span>
        </div>
        {SHOP_ITEMS.map((item) => (
          <ShopItem
            key={item.id}
            item={item}
            onBuy={() => handleBuyItem(item)}
            canAfford={coins >= item.price}
          />
        ))}
      </Drawer>

      {/* Stats Modal */}
      <Modal isOpen={isStatsOpen} onClose={() => setIsStatsOpen(false)} title="ACHIEVEMENTS">
        <div className="mb-4">
          <div className="grid grid-cols-2 gap-2 mb-4 text-[10px] text-lcd-dark">
            <div className="p-2 border-2 border-lcd-dark">
              <div className="text-[8px] text-lcd-mid">TOTAL FEEDS</div>
              <div className="font-bold">{totalFeeds}</div>
            </div>
            <div className="p-2 border-2 border-lcd-dark">
              <div className="text-[8px] text-lcd-mid">TOTAL PETS</div>
              <div className="font-bold">{totalPets}</div>
            </div>
            <div className="p-2 border-2 border-lcd-dark">
              <div className="text-[8px] text-lcd-mid">TOTAL BRUSHES</div>
              <div className="font-bold">{totalBrushes}</div>
            </div>
            <div className="p-2 border-2 border-lcd-dark">
              <div className="text-[8px] text-lcd-mid">AGE</div>
              <div className="font-bold">{age}</div>
            </div>
            <div className="p-2 border-2 border-lcd-dark col-span-2">
              <div className="text-[8px] text-lcd-mid">COINS</div>
              <div className="font-bold">${coins}</div>
            </div>
          </div>
        </div>
        <div className="text-[10px] font-bold text-lcd-dark mb-2 uppercase">Achievements</div>
        {achievements.map((a) => (
          <AchievementItem key={a.id} achievement={a} />
        ))}
      </Modal>

      {/* Settings Modal */}
      <Modal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} title="SETTINGS">
        <div className="space-y-4">
          <div>
            <label className="text-[10px] text-lcd-dark uppercase block mb-2">Hog Name</label>
            <input
              type="text"
              value={hogName}
              onChange={(e) => setHogName(e.target.value.toUpperCase())}
              onBlur={(e) => {
                if (e.target.value !== hogName) {
                  posthog.capture("hog_renamed", { new_name: e.target.value.toUpperCase() });
                }
              }}
              maxLength={10}
              className="w-full p-2 border-2 border-lcd-dark bg-lcd-bg text-lcd-dark text-[12px] uppercase"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-lcd-dark uppercase">Sound Effects</span>
            <button
              onClick={() => {
                const newValue = !soundEnabled;
                setSoundEnabled(newValue);
                posthog.capture("sound_toggled", { sound_enabled: newValue });
              }}
              className={`w-12 h-6 border-2 border-lcd-dark ${soundEnabled ? "bg-lcd-dark" : "bg-lcd-bg"}`}
            >
              <span className={`text-[8px] ${soundEnabled ? "text-lcd-bg" : "text-lcd-dark"}`}>
                {soundEnabled ? "ON" : "OFF"}
              </span>
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-lcd-dark uppercase">Auto Save</span>
            <button
              onClick={() => setAutoSave(!autoSave)}
              className={`w-12 h-6 border-2 border-lcd-dark ${autoSave ? "bg-lcd-dark" : "bg-lcd-bg"}`}
            >
              <span className={`text-[8px] ${autoSave ? "text-lcd-bg" : "text-lcd-dark"}`}>
                {autoSave ? "ON" : "OFF"}
              </span>
            </button>
          </div>
          <div className="pt-4 border-t-2 border-lcd-dark">
            <RetroButton onClick={() => {
              posthog.capture("game_reset", {
                hog_name: hogName,
                final_age: age,
                final_coins: coins,
                final_total_feeds: totalFeeds,
                final_total_pets: totalPets,
                final_total_brushes: totalBrushes,
                final_stats: stats,
              });
              setStats(INITIAL_STATS);
              setInventory(INITIAL_INVENTORY);
              setCoins(100);
              setAge(0);
              setTotalFeeds(0);
              setTotalPets(0);
              setTotalBrushes(0);
              setIsSettingsOpen(false);
              showNotification("GAME RESET!");
            }} size="md">
              RESET GAME
            </RetroButton>
          </div>
        </div>
      </Modal>

      {/* Main Game Screen */}
      <div className="w-full max-w-xl">
        <div className="bg-[#2a2a2a] p-6 rounded-lg pixel-border">
          <div className="bg-lcd-bg p-6 scanlines lcd-glow">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-lcd-dark">HOGOTCHI</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-1 border-2 border-lcd-dark bg-lcd-light">
                  <span className="text-[10px] text-lcd-dark">${coins}</span>
                </div>
                <IconButton id="stats-button" onClick={() => { setIsStatsOpen(true); posthog.capture("stats_viewed", { hog_name: hogName, total_feeds: totalFeeds, total_pets: totalPets, total_brushes: totalBrushes, age: age, coins: coins }); }}>★</IconButton>
                <IconButton id="shop-button" onClick={() => { setIsShopOpen(true); posthog.capture("shop_opened", { coins_available: coins }); }}>$</IconButton>
                <IconButton id="settings-button" onClick={() => { setIsSettingsOpen(true); posthog.capture("settings_opened", { hog_name: hogName }); }}>⚙</IconButton>
              </div>
            </div>

            {/* Pet Display Area */}
            <div id="pet-display" className="bg-screen-bg border-4 border-lcd-dark p-6 mb-6">
              <div className="flex flex-col items-center">
                <div className={`transition-transform ${getAnimationClass(mood, isActing)}`}>
                  <div className="w-[150px] h-[150px] flex items-center justify-center">
                    <Image
                      src={getHogSprite(currentAction)}
                      alt={hogName}
                      width={150}
                      height={150}
                      className="drop-shadow-md object-contain max-w-full max-h-full"
                      style={{ imageRendering: "auto" }}
                      priority
                    />
                  </div>
                </div>
                <div className="text-center mt-4">
                  <div className="text-[14px] font-bold text-lcd-dark">{hogName}</div>
                  <div className="text-[10px] text-lcd-mid mt-1">AGE: {age}</div>
                  <div className="text-[10px] text-lcd-dark animate-blink mt-2 h-4">
                    {`> ${message}`}
                  </div>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div id="stats-bars" className="space-y-3 mb-6">
              <SegmentedBar label="FOOD" value={stats.hunger} />
              <SegmentedBar label="HAPPY" value={stats.happiness} />
              <SegmentedBar label="ENERGY" value={stats.energy} />
              <SegmentedBar label="SPIKY" value={stats.spikiness} />
            </div>

            {/* Inventory */}
            <div id="inventory-section" className="mb-6">
              <div className="text-[10px] font-bold text-lcd-dark mb-2 uppercase">Inventory</div>
              <div className="flex gap-2 flex-wrap">
                {inventory.map((item) => (
                  <InventorySlot
                    key={item.id}
                    item={item}
                    selected={selectedItem === item.id}
                    onSelect={() => setSelectedItem(selectedItem === item.id ? null : item.id)}
                    onUse={handleUseItem}
                  />
                ))}
                {selectedItem && (
                  <RetroButton onClick={handleUseItem} size="md">
                    USE
                  </RetroButton>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div id="action-buttons" className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <RetroButton id="feed-button" onClick={handleFeed} size="lg">FEED</RetroButton>
              <RetroButton id="pet-button" onClick={handlePet} size="lg">PET</RetroButton>
              <RetroButton id="brush-button" onClick={handleBrush} size="lg">BRUSH</RetroButton>
              <RetroButton id="play-button" onClick={handlePlay} disabled={stats.energy < 20} size="lg">PLAY</RetroButton>
              <RetroButton id="sleep-button" onClick={handleSleep} size="lg">SLEEP</RetroButton>
            </div>
          </div>

          {/* Bottom label - triple click to trigger test error */}
          <div className="text-center mt-4">
            <span
              className="text-[10px] text-lcd-bg/50 uppercase tracking-widest cursor-default select-none"
              onClick={handleSecretClick}
            >
              PostHog Labs
            </span>
          </div>
        </div>
      </div>

      {/* Hidden error trigger for testing PostHog source maps */}
      <ErrorTrigger shouldThrow={triggerError} />
    </div>
  );
}
