export {};

declare class Stringified<T> extends String {
  private ___stringified: T;
}

declare global {

  interface HTMLDialogElement extends HTMLElement {
    open: boolean;
    returnValue: string;
    close(returnValue?: string): void;
    show(): void;
    showModal(): void;
  }

  var HTMLDialogElement: {
    prototype: HTMLDialogElement;
    new (): HTMLDialogElement;
  };

  interface WindowEventMap {
    download: CustomEvent<void>;
  }

  interface DocumentEventMap {
    ['filezonedropaction']: CustomEvent<{ files: FileList | null }>;
  }

  interface ErrorOptions {
    cause?: unknown;
  }

  interface Error {
    cause?: unknown;
  }

  interface ErrorConstructor {
    new (message?: string, options?: ErrorOptions): Error;
    (message?: string, options?: ErrorOptions): Error;
  }

  interface IDBEventTarget extends EventTarget {
    result: IDBDatabase;
  }

  interface IDBEvent extends IDBVersionChangeEvent {
    target: IDBEventTarget;
  }

  interface DataTransfer {
    dropEffect: 'none' | 'copy' | 'link' | 'move';
    effectAllowed:
      | 'none'
      | 'copy'
      | 'link'
      | 'move'
      | 'copyLink'
      | 'copyMove'
      | 'linkMove'
      | 'all'
      | 'uninitialized';
    setData: (format: string, data: string) => void;
  }

  interface DragEvent extends Event {
    /* @ts-ignore */
    dataTransfer: DataTransfer;
  }

  interface File extends Blob {
    readonly lastModified: number;
    readonly name: string;
    readonly webkitRelativePath: string;
  }

  interface Navigator {
    readonly standalone?: boolean;
    msSaveBlob?: (blob: Blob, defaultName?: string) => boolean;
    msSaveOrOpenBlob: (blobOrBase64: Blob | string, filename: string) => void;
  }

  interface Window {
    JSON: {
      stringify<T extends unknown>(
        value: T,
        replacer?: (key: string, value: any) => any,
        space?: string | number
      ): string & Stringified<T>;
      parse(text: string, reviver?: (key: any, value: any) => any): any;
      parse<T extends unknown>(
        text: string | Stringified<T>,
        reviver?: (key: any, value: any) => any
      ): T | null;
    };
    HTMLDialogElement: typeof HTMLDialogElement;
  }

  interface ImportMetaEnv {
    BASE_URL: string;
    MODE: string;
    DEV: boolean;
    PROD: boolean;
    SSR: boolean;
    [key: string]: any;
  }

  interface ImportMeta {
    url: string;
    readonly env: ImportMetaEnv;
  }
}
