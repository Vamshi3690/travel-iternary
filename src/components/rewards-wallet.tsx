"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";

type LedgerRow = {
  id: string;
  pointsDelta: number;
  reason: string;
  rewardType: string;
  voucherCode: string | null;
  createdAt: string;
};

type WalletData = {
  balance: number;
  uploadsToday: number;
  remainingToday: number;
  dailyCap: number;
  localGuideBadge: boolean;
  featuredShotCount: number;
  proExpiresAt: string | null;
  plan: "free" | "pro";
  ledger: LedgerRow[];
};

const MILESTONES = [
  {
    id: "pro_7d" as const,
    cost: 250,
    title: "7 Days of Pro Tier",
    desc: "Offline Maps + Multi-City Routing + 20 diary photos per entry.",
  },
  {
    id: "pro_30d" as const,
    cost: 500,
    title: "1 Month Pro + Local Guide Badge",
    desc: "30 days of Pro Tier plus the verified Local Guide badge on your profile.",
  },
  {
    id: "partner_voucher" as const,
    cost: 1000,
    title: "Partner Café Perk Voucher",
    desc: "Complimentary Irani Chai & Osmania Biscuit or 15% off at partner cafés in Hyderabad.",
  },
];

export function RewardsWallet({ notify }: { notify: (msg: string) => void }) {
  const { isSignedIn, isLoaded } = useUser();
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeeming, setRedeeming] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    setLoading(true);
    fetch("/api/rewards")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.wallet) setWallet(data.wallet);
      })
      .finally(() => setLoading(false));
  }, [isLoaded, isSignedIn]);

  async function redeem(rewardId: "pro_7d" | "pro_30d" | "partner_voucher") {
    setRedeeming(rewardId);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rewardId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not redeem reward.");
      setWallet(data.wallet);
      notify(
        data.reward.voucherCode
          ? `Redeemed! Voucher code: ${data.reward.voucherCode}`
          : `Unlocked ${data.reward.title}!`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not redeem reward.");
    } finally {
      setRedeeming(null);
    }
  }

  if (!isSignedIn) {
    return (
      <div className="rewards-wallet">
        <p className="eyebrow">EXPLORER POINTS &amp; REWARDS</p>
        <h3>Sign in to open your Rewards Wallet</h3>
        <p>
          Contribute original photos &amp; tips on any Place or Food card to earn <strong>+10 pts</strong>{" "}
          (verified) or <strong>+50 pts</strong> (hero cover score ≥ 8.0), redeemable for Pro days and
          Hyderabad partner café perks.
        </p>
      </div>
    );
  }

  if (loading && !wallet) {
    return <p className="profile-empty">Loading Explorer Points wallet…</p>;
  }

  const balance = wallet?.balance ?? 0;

  return (
    <div className="rewards-wallet">
      <div className="rewards-summary">
        <div>
          <p className="eyebrow">EXPLORER POINTS WALLET</p>
          <h3 className="mono-metric">{balance.toLocaleString("en-IN")} pts</h3>
          <div className="diary-meta">
            <span className="profile-tier">{wallet?.plan === "pro" ? "Pro Tier" : "Free Explorer"}</span>
            {wallet?.localGuideBadge && <span className="verified-badge">★ Local Guide</span>}
            {wallet && wallet.featuredShotCount > 0 && (
              <span className="clone-count-badge">📸 {wallet.featuredShotCount} Featured Shots</span>
            )}
          </div>
        </div>
        <div className="rewards-quota mono-metric">
          <strong>{wallet?.remainingToday ?? 5} / {wallet?.dailyCap ?? 5}</strong>
          <span>uploads left today</span>
          {wallet?.proExpiresAt && (
            <small>Pro until {new Date(wallet.proExpiresAt).toLocaleDateString()}</small>
          )}
        </div>
      </div>

      <div className="rewards-milestones">
        {MILESTONES.map((item) => {
          const canRedeem = balance >= item.cost;
          return (
            <article key={item.id} className="milestone-card">
              <span className="mono-metric milestone-cost">{item.cost.toLocaleString("en-IN")} pts</span>
              <h4>{item.title}</h4>
              <p>{item.desc}</p>
              <button
                type="button"
                className={canRedeem ? "profile-primary" : "milestone-locked"}
                disabled={!canRedeem || redeeming === item.id}
                onClick={() => void redeem(item.id)}
              >
                {redeeming === item.id
                  ? "Redeeming…"
                  : canRedeem
                    ? "Redeem reward"
                    : `${item.cost - balance} pts to go`}
              </button>
            </article>
          );
        })}
      </div>

      <div className="rewards-ledger">
        <p className="eyebrow">IMMUTABLE POINTS LEDGER</p>
        {wallet && wallet.ledger.length > 0 ? (
          <ul className="ledger-list">
            {wallet.ledger.map((row) => (
              <li key={row.id}>
                <div>
                  <strong>{row.reason}</strong>
                  <small>
                    {new Date(row.createdAt).toLocaleString()}
                    {row.voucherCode ? ` · Code: ${row.voucherCode}` : ""}
                  </small>
                </div>
                <span className={row.pointsDelta >= 0 ? "ledger-delta plus mono-metric" : "ledger-delta minus mono-metric"}>
                  {row.pointsDelta >= 0 ? `+${row.pointsDelta}` : row.pointsDelta}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="profile-empty">No point transactions yet. Upload your first photo &amp; tip on Explore or Food!</p>
        )}
      </div>
    </div>
  );
}
