import * as React from 'react';
/* @NOTE: `useSearchParams(...)` is only defined in React-Router v6 not v5 */
//import { useSearchParams } from "react-router-dom";
import { useLocation, useHistory } from 'react-router-dom';
import { useEffectCallback, useBeforePageUnload } from 'react-busser';

import type { MutableRefObject } from 'react';
import type {
  CurrentPageTriggerDetail,
  PaginatorEventHandlers,
} from '../helpers';

import { IS_TEST_ENV, IS_DEV_ENV, PAGINATOR_EVENTS } from '../helpers';

export const canUseDOM =
  typeof window !== 'undefined' && typeof window.document !== 'undefined';

let styleUsage = null;

/* @NOTE: `useSearchParams(...)` is only defined in React-Router v6 not v5 */
export const useSearchParams = (canReplace = false) => {
  const pageLocation = useLocation();
  const history = useHistory();
  const searchParams = new URLSearchParams(
    pageLocation ? pageLocation.search : history.location.search
  );

  const setURLSearchParams = (
    newSearchParams:
      | Record<string, string>
      | URLSearchParams
      | undefined
      | string
      | string[][],
    unloadPageOnNavigate = false
  ) => {
    const nextSearchParams = new URLSearchParams(newSearchParams);

    const url = new URL(
      `${pageLocation.pathname}${nextSearchParams
        .toString()
        .replace(/^([^?]+)/, '?$1')}`,
      window.location.origin
    );

    if (unloadPageOnNavigate) {
      window.location.assign(url.href);
    } else {
      if (newSearchParams instanceof URLSearchParams) {
        history.replace(url.href.replace(window.location.origin, ''));
        return;
      }
      if (canReplace) {
        history.replace(url.href.replace(window.location.origin, ''));
      } else {
        history.push(url.href.replace(window.location.origin, ''));
      }
    }
  };

  return [searchParams, setURLSearchParams] as const;
};

/* @HINT: `useLayoutEffect(...)` warns during SSR; fall back to useEffect on the server. */
export const useIsomorphicLayoutEffect =
  canUseDOM && typeof React.useLayoutEffect === 'function'
    ? React.useLayoutEffect
    : React.useEffect;

/* @HINT: Inject styles before layout when React supports it (React 18+). */
const useStyleInsertionEffect: typeof React.useLayoutEffect =
  (React as unknown as { useInsertionEffect?: typeof React.useLayoutEffect })
    .useInsertionEffect ?? useIsomorphicLayoutEffect;

/**
 * useMergeRef:
 *
 * Merge a local ref with a forwarded ref (object or callback).
 *
 * @param {Array.<React.Ref<T> | undefined>} refs -
 *
 * @returns {(node: T | null) => void}
 */
function useMergedRef<T>(...refs: Array<React.Ref<T> | undefined>) {
  return React.useCallback(
    (node: T | null) => {
      refs.forEach((ref) => {
        if (typeof ref === 'function') ref(node);
        else if (ref) (ref as React.MutableRefObject<T | null>).current = node;
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    refs
  );
}

/**
 * useRoutingChanged:
 *
 * Executes a callback whenever the history URL state is changed.
 * Detect when the route of a ReactJS page component has changed.
 *
 * @param {Function} callback -
 *
 * @returns {void}
 */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-function-type */
export function useRoutingChanged(callback = (() => undefined) as Function) {
  const stableCallback = useEffectCallback(() => callback(), {
    immutableRef: true,
  });

  React.useEffect(() => {
    function onHistoryEntryModified() {
      stableCallback();
    }

    window.addEventListener('popstate', onHistoryEntryModified, false);

    return () => {
      window.removeEventListener('popstate', onHistoryEntryModified, false);
    };
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  useBeforePageUnload(
    () => {
      window.setTimeout(() => {
        stableCallback();
      }, 0);
    },
    {
      when: true,
      message: '',
      extraWatchProperty: '',
    }
  );
}

/**
 * useShareStyle:
 *
 * Adds a <style> tag once and removes it only when the LAST component that needs
 * it unmounts.
 *
 * @param {String} id -
 * @param {String} cssText -
 *
 * @returns {Void}
 */
function useSharedStyle(id: string, cssText: string) {
  const [$styleUsage] = React.useState(() => {
    return (styleUsage = new Map<string, number>()), styleUsage;
  });

  useRoutingChanged(() => {
    if (canUseDOM) {
      const $style = window.document.getElementById(id);
      if ($style) {
        window.document.head.removeChild($style);
      }
    }
  });

  useBeforePageUnload(
    () => {
      window.setTimeout(() => {
        styleUsage = null;
      }, 0);
    },
    {
      when: $styleUsage !== null && $styleUsage.size === 0,
      message: '',
      extraWatchProperty: '',
    }
  );

  useStyleInsertionEffect(() => {
    const count = $styleUsage.get(id) ?? 0;
    $styleUsage.set(id, count + 1);

    if (count === 0 && !window.document.getElementById(id)) {
      const style = window.document.createElement('style');
      style.id = id;
      style.textContent = cssText;
      window.document.head.appendChild(style);
    }

    return () => {
      const next = ($styleUsage.get(id) ?? 1) - 1;
      if (next > 0) {
        $styleUsage.set(id, next);
        return;
      }
      $styleUsage.delete(id);
      window.document.getElementById(id)?.remove();
    };
  }, [id, cssText]);
}

/**
 * @typedef {Object} PaginatorEventHandlers
 * @property {Function} onPrev -
 * @property {Function} onNext -
 * @property {Function} onPrevSpan -
 * @property {Function} onNextSpan -
 * @property {(page:Number) => void} onCurrentPage -
 */

/**
 * usePaginatorEventBridge:
 *
 * Subscribes the wrapper node to the paginator's custom events.
 * Every handler must be referentially stable — pass callbacks created with
 * `useEffectCallback(..., { immutableRef: true })`.
 *
 * @param {React.MutableRefObject} domRef -
 * @param {PaginatorEventHandlers} handlers -
 * @param {String} eventNamePrefix -
 *
 * @returns {void}
 */
export const usePaginatorEventBridge = (
  domRef: /*RefObject<HTMLElement | null>*/ MutableRefObject<HTMLElement | null>,
  handlers: PaginatorEventHandlers,
  eventNamePrefix: string
) => {
  const { onPrev, onNext, onPrevSpan, onNextSpan, onCurrentPage } = handlers;

  React.useEffect(() => {
    const node = domRef.current;

    if (node === null) {
      return;
    }

    const handlePrev = () => onPrev();
    const handleNext = () => onNext();
    const handlePrevSpan = () => onPrevSpan();
    const handleNextSpan = () => onNextSpan();
    const handleCurrent = (event: Event) => {
      const { detail } = event as CustomEvent<CurrentPageTriggerDetail>;
      onCurrentPage(Number(detail.page));
    };

    node.addEventListener(
      eventNamePrefix + PAGINATOR_EVENTS.prev,
      handlePrev,
      false
    );
    node.addEventListener(
      eventNamePrefix + PAGINATOR_EVENTS.next,
      handleNext,
      false
    );
    node.addEventListener(
      eventNamePrefix + PAGINATOR_EVENTS.prevSpan,
      handlePrevSpan,
      false
    );
    node.addEventListener(
      eventNamePrefix + PAGINATOR_EVENTS.nextSpan,
      handleNextSpan,
      false
    );
    node.addEventListener(
      eventNamePrefix + PAGINATOR_EVENTS.current,
      handleCurrent,
      false
    );

    return () => {
      node.removeEventListener(
        eventNamePrefix + PAGINATOR_EVENTS.prev,
        handlePrev,
        false
      );
      node.removeEventListener(
        eventNamePrefix + PAGINATOR_EVENTS.next,
        handleNext,
        false
      );
      node.removeEventListener(
        eventNamePrefix + PAGINATOR_EVENTS.prevSpan,
        handlePrevSpan,
        false
      );
      node.removeEventListener(
        eventNamePrefix + PAGINATOR_EVENTS.nextSpan,
        handleNextSpan,
        false
      );
      node.removeEventListener(
        eventNamePrefix + PAGINATOR_EVENTS.current,
        handleCurrent,
        false
      );
    };
  }, [onPrev, onNext, onPrevSpan, onNextSpan, onCurrentPage]);
};

/**
 * usePageSearchParam:
 *
 * Reads and writes the current page through [React-Router].
 *
 * @param {String} pageSearchParamName -
 * @param {Number} initialCurrentPage -
 *
 * @returns {Object}
 */
export const usePageSearchParam = (
  pageSearchParamName: string,
  initialCurrentPage: number
) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const canUseURLState =
    typeof pageSearchParamName === 'string' && pageSearchParamName.length > 0;

  const rawURLPage = canUseURLState
    ? Number(searchParams.get(pageSearchParamName))
    : Number.NaN;
  /* 
    @INFO:
    
    Search params like `?page=abc` can produce `NaN` and poison every derived value.
    Therefore, keep track of a guard flag for when URL params might be unusable.
  */
  const urlPageIsUsable = Number.isInteger(rawURLPage) && rawURLPage >= 1;
  /*
    @INFO:
    
    When URL state is on the URL, then that becomes the source of truth,
    which is what makes browser back/forward move the paginator.
    
    Local state is the fallback and will be initialized via `initialCurrentPage`.
  */
  const rawPageIndex =
    canUseURLState && urlPageIsUsable ? rawURLPage - 1 : initialCurrentPage;

  const writePageIndexToURL = useEffectCallback(
    (pageIndex: number) => {
      if (!canUseURLState) {
        return;
      }
      /* @HINT: clone — never mutate the router's own URLSearchParams. */
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set(pageSearchParamName, String(pageIndex + 1));
      setSearchParams(nextParams);
    },
    { immutableRef: true }
  );

  return {
    searchParams,
    canUseURLState,
    rawPageIndex,
    writePageIndexToURL,
  } as const;
};

function getUseId(): () => string | object {
  /*
    @HINT:
    
    We need fully clone React function here to avoid webpack warning
    for React v17 do not export `useId`
  */
  const fullClone: typeof React & { useId(): string } = {
    useId: () => '',
    ...React,
  };

  return 'useId' in React ? fullClone['useId'] : Object.create(function () {});
}

let uuid = 0;

/** @private Note only worked in develop env. Not work in production. */
export function resetUuid() {
  if (IS_DEV_ENV) {
    uuid = 0;
  }
}

/**
 * Generate a valid HTML id from prefix and key.
 * Sanitizes the key by replacing invalid characters with hyphens.
 *
 * @param {String} prefix - The prefix for the id
 * @param {React.Key} key - The key from React element, may contain spaces or invalid characters
 *
 * @returns {String} A valid HTML id string
 */
export function getId(prefix: string, key: React.Key): string {
  // React.Key can be string | number, convert to string first
  const keyStr = String(key);

  // Valid id characters: letters, digits, hyphen, underscore, colon, period
  // Replace all invalid characters (including spaces) with hyphens to preserve length
  const sanitizedKey = keyStr.replace(/[^a-zA-Z0-9_.:-]/g, '-');

  return `${prefix}-${sanitizedKey}`;
}

const useOriginId = getUseId();

/**
 * useGenericId:
 *
 * Returns a serially generated id in any environment
 * that remains the same across renders an is SSR-safe
 *
 * @param {=String} id
 *
 * @returns {String}
 */
export const useGenericId =
  typeof useOriginId === 'function'
    ? // @HINT: Use React `useId`
      function (id?: string) {
        const reactId = useOriginId() as string;

        if (id) {
          // @HINT: `id` passed in is used as single source of truth
          return id;
        }

        if (IS_TEST_ENV) {
          // @HINT: `test` env always return mock id
          return 'test-id';
        }

        return reactId;
      }
    : // @HINT: Use compatible of `useId`
      function (id?: string) {
        // `innerId` for accessibility usage. Only work in client side
        const [innerId, setInnerId] = React.useState<string>('ssr-id');

        React.useEffect(() => {
          if (innerId === 'ssr-id') {
            const nextId = uuid;
            uuid += 1;

            const randomBase = (
              (Math.random() / 0.95 + 1) *
              new Date().getTime()
            )
              .toString(32)
              .replace(/([.\d])+/g, '');

            setInnerId(`rc_unique_${nextId}${randomBase}`);
          }
        }, []);

        if (id) {
          // @HINT: `id` passed in is used as single source of truth
          return id;
        }

        if (IS_TEST_ENV) {
          // @HINT: `test` env always return mock id
          return 'test-id';
        }

        return innerId;
      };

export { useMergedRef, useSharedStyle };
