import { useEffect, useRef } from "react";

export type Prompt = {
  question: string;
  action: string;
  proceed: () => void;
  save?: () => void;
};

export function Confirm({
  prompt,
  close,
}: {
  prompt: Prompt;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="confirm-action"
      aria-labelledby="decision"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <p id="decision">{prompt.question}</p>
      <div className="tabs">
        <button autoFocus onClick={close}>
          取消
        </button>
        {prompt.save && (
          <button
            onClick={() => {
              close();
              prompt.save!();
            }}
          >
            存到雲端並離開
          </button>
        )}
        <button
          className="danger"
          onClick={() => {
            close();
            prompt.proceed();
          }}
        >
          {prompt.action}
        </button>
      </div>
    </dialog>
  );
}
