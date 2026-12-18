import { useDropzone, type Accept } from 'react-dropzone';
import { Paperclip, X } from 'lucide-react';
import { Button } from './Button';
import { IconButton } from './IconButton';
import styles from './FileAttach.module.css';

export interface FileAttachProps {
  label?: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  accept?: Accept;
  maxBytes?: number;
}

export function FileAttach({ label = 'Attach file', file, onFileChange, accept, maxBytes }: FileAttachProps) {
  const { getRootProps, getInputProps, open } = useDropzone({
    multiple: false,
    noClick: true,
    noKeyboard: true,
    accept,
    maxSize: maxBytes,
    onDropAccepted: (files) => onFileChange(files[0] ?? null),
  });

  return (
    <div {...getRootProps({ className: styles.root })}>
      <input {...getInputProps()} aria-label={label} data-testid="file-attach-input" />
      <Button variant="secondary" size="sm" icon={Paperclip} onClick={open}>
        {label}
      </Button>
      {file && (
        <span className={styles.chip}>
          <span className={styles.name}>{file.name}</span>
          <IconButton icon={X} label={`Remove attachment ${file.name}`} size="sm" onClick={() => onFileChange(null)} />
        </span>
      )}
    </div>
  );
}
