import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useI18n } from '../../i18n/index.ts';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  closeOnBackdrop?: boolean;
  closeLabel?: string;
  className?: string;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  actions,
  closeOnBackdrop = true,
  closeLabel,
  className,
}: ModalProps) {
  const { t } = useI18n();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const dialogEl = dialogRef.current;
    if (dialogEl && !dialogEl.contains(document.activeElement)) {
      dialogEl.focus();
    }

    return () => {
      const toRestore = previousFocusRef.current;
      previousFocusRef.current = null;
      if (toRestore && toRestore.isConnected) {
        toRestore.focus();
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="bt-modal-backdrop"
      data-testid="modal-backdrop"
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={className ? `bt-modal-dialog ${className}` : 'bt-modal-dialog'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="modal-dialog"
      >
        <div className="bt-modal-header">
          <h2 id={titleId} className="bt-modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="bt-modal-close"
            aria-label={closeLabel ?? t('common.close')}
            data-testid="modal-close-btn"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className="bt-modal-body">{children}</div>

        {actions ? <div className="bt-modal-actions">{actions}</div> : null}
      </div>
    </div>
  );
}
