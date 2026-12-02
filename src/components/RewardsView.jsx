import { dateTime } from "../lib/format.js";
import { Icon } from "./Icons.jsx";

const TIER_CLASS = ["is-baguhan", "is-silver", "is-gold"];

export function TierBadge({ tier, tierIndex = 0 }) {
  return (
    <span className={`ins-tier ${TIER_CLASS[tierIndex] ?? ""}`}>
      <Icon name="star" size={14} />
      {tier}
    </span>
  );
}

export function PerkCard({ perk }) {
  return (
    <li className={`ins-perk ${perk.unlocked ? "is-unlocked" : ""}`}>
      <span className="ins-perk__icon" aria-hidden="true">
        <Icon name={perk.unlocked ? "gift" : "lock"} size={18} />
      </span>
      <div>
        <strong>{perk.title}</strong>
        {perk.detail && <p>{perk.detail}</p>}
        <span className={`ins-perk__state ${perk.unlocked ? "is-on" : ""}`}>
          {perk.unlocked ? "Unlocked" : perk.requirement}
        </span>
      </div>
    </li>
  );
}

// Store Owner "Suki" loyalty screen.
export function RewardsView({ rewards }) {
  if (!rewards) return null;
  const { points, tier, tierIndex, tierFloor, nextTier, nextTierPoints } = rewards;
  const progress = nextTierPoints ? Math.min(100, ((points - tierFloor) / (nextTierPoints - tierFloor)) * 100) : 100;
  const remaining = nextTierPoints ? Math.max(0, nextTierPoints - points) : 0;

  return (
    <div className="ins-rewards screen-enter">
      <section className="ins-rewards__hero" aria-labelledby="rewards-points">
        <div className="ins-rewards__top">
          <TierBadge tier={tier} tierIndex={tierIndex} />
          <span className="ins-rewards__program">Alalay Suki Rewards</span>
        </div>
        <p className="ins-rewards__points">
          <strong id="rewards-points" className="num">
            {points.toLocaleString("en-PH")}
          </strong>
          <span>Alalay points</span>
        </p>
        <div
          className="ins-progress"
          role="progressbar"
          aria-label={nextTier ? `Progress to ${nextTier}` : "Top tier reached"}
          aria-valuemin={tierFloor}
          aria-valuemax={nextTierPoints ?? points}
          aria-valuenow={points}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <p className="ins-rewards__next num">
          {nextTier ? (
            <>
              <strong>{remaining.toLocaleString("en-PH")} pts</strong> to {nextTier}
            </>
          ) : (
            "You've reached the top tier."
          )}
        </p>
      </section>

      <dl className="ins-rewards__stats">
        <div>
          <dt>
            <Icon name="flame" size={16} /> Logging streak
          </dt>
          <dd className="num">
            {rewards.streakDays} {rewards.streakDays === 1 ? "day" : "days"}
          </dd>
        </div>
        <div>
          <dt>
            <Icon name="building" size={16} /> Verified visits
          </dt>
          <dd className="num">{rewards.verifiedVisitsCount}</dd>
        </div>
        <div>
          <dt>
            <Icon name="badge" size={16} /> Loan readiness
          </dt>
          <dd>
            <span className="num">{rewards.loanReadinessScore}</span>
            <small>/100</small>
          </dd>
        </div>
      </dl>

      <section className="ins-card" aria-labelledby="earn-title">
        <header className="ins-card__head">
          <h3 id="earn-title">How you earn</h3>
        </header>
        <p className="ins-earn">
          <span className="ins-earn__pts num">+{rewards.pointsPerVisit}</span>
          <span>
            Each time branch staff confirm your QR pass visit.
            {rewards.lastVerifiedAt && <small> Last verified {dateTime(rewards.lastVerifiedAt)}.</small>}
          </span>
        </p>
      </section>

      <section aria-labelledby="perks-title">
        <div className="section-heading ins-perks-head">
          <h2 id="perks-title">Cebuana Lhuillier perks</h2>
          <span className="num">
            {rewards.perks.filter((p) => p.unlocked).length} of {rewards.perks.length} unlocked
          </span>
        </div>
        <ul className="ins-perks">
          {rewards.perks.map((perk) => (
            <PerkCard key={perk.id} perk={perk} />
          ))}
        </ul>
      </section>
      <p className="ins-footnote">
        Demo program. Perks and the readiness score are illustrative, not an offer or a credit decision.
      </p>
    </div>
  );
}
