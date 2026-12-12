import { Button } from "./Button";
import { ArrowLeftIcon, ArrowRightIcon } from "./Icons";
import { joinClassNames } from "./joinClassNames";
import { pageSlots } from "./pageNumbers";

const NUMBER_FORMAT = new Intl.NumberFormat("en");

type Props = {
  /** Names the list for screen readers, e.g. "Coin history". */
  label: string;
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
};

/**
 * The controls under a list that shows one page at a time (STYLES.md section 7): Previous, the
 * page numbers, and Next. Where the list is narrow (phones, the members on the side), "Page 2 of
 * 9" takes the numbers' place. A list with a single page has no controls.
 */
export function Pagination({ label, page, pageCount, onChange }: Props) {
  if (pageCount <= 1) {
    return null;
  }

  return (
    <nav aria-label={`${label} pages`} className="@container">
      <div className="flex items-center justify-between gap-2 @lg:justify-center">
        <Button
          variant="secondary"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ArrowLeftIcon />
        </Button>

        <ol className="hidden items-center @lg:flex">
          {pageSlots(page, pageCount).map((slot) => (
            <li key={slot}>
              {typeof slot === "number" ? (
                <PageButton page={slot} isCurrent={slot === page} onChoose={() => onChange(slot)} />
              ) : (
                <span aria-hidden="true" className="inline-block min-w-11 text-center text-ink-faint">
                  ...
                </span>
              )}
            </li>
          ))}
        </ol>
        {/* Read out when it changes. Wide lists already show it with the numbers. */}
        <p aria-live="polite" className="text-center mono-label text-ink-soft @lg:sr-only">
          Page {NUMBER_FORMAT.format(page)} of {NUMBER_FORMAT.format(pageCount)}
        </p>

        <Button
          variant="secondary"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onChange(page + 1)}
        >
          <ArrowRightIcon />
        </Button>
      </div>
    </nav>
  );
}

type PageButtonProps = {
  page: number;
  isCurrent: boolean;
  onChoose: () => void;
};

function PageButton({ page, isCurrent, onChoose }: PageButtonProps) {
  const pageText = NUMBER_FORMAT.format(page);
  return (
    <button
      type="button"
      aria-label={`Page ${pageText}`}
      aria-current={isCurrent ? "page" : undefined}
      onClick={onChoose}
      className={joinClassNames(
        "min-h-11 min-w-11 rounded-md px-2 font-medium transition-colors",
        isCurrent ? "text-page button-fill-ink" : "text-ink-soft button-hover-fill-surface hover:text-ink",
      )}
    >
      {pageText}
    </button>
  );
}
