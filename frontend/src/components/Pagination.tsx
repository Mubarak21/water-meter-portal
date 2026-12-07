interface Props {
    page: number;
    totalPages: number;
    total: number;
    onPageChange: (page: number) => void;
  }
  
  export function Pagination({ page, totalPages, total, onPageChange }: Props) {
    return (
      <nav className="pagination" aria-label="Pagination">
        <span>
          Page {page} of {totalPages} ({total} {total === 1 ? 'meter' : 'meters'})
        </span>
        <div>
          <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            Previous
          </button>
          <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
            Next
          </button>
        </div>
      </nav>
    );
  }