import { AgendaQuoteRow } from './AgendaQuoteRow';
import { GoalCategoriesStrip } from './GoalCategoriesStrip';
import { HabitCareCards } from './HabitCareCards';
import { HeroCard } from './HeroCard';

export function HojeView() {
  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 min-w-0 flex flex-col">
          <HeroCard />
        </div>
        <div className="lg:col-span-5 min-w-0 flex flex-col">
          <AgendaQuoteRow />
        </div>
      </div>

      <GoalCategoriesStrip />
      <HabitCareCards />
    </div>
  );
}
