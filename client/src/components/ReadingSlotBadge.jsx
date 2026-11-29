import { getSlotLabel } from '../utils/readings';

/**
 * ReadingSlotBadge — displays human-friendly slot label without exposing raw enums.
 */
export default function ReadingSlotBadge({ slot }) {
  return (
    <span className="inline-flex items-center rounded-full bg-sand/70 px-2.5 py-0.5 text-xs font-semibold text-forest">
      {getSlotLabel(slot)}
    </span>
  );
}
