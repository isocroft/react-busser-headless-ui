import React, { useRef, useEffect } from 'react';
import { useTextFilteredList } from 'react-busser';
import pick from 'lodash.pick';
/* 
  const pick = (obj, keys) => {
    return Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]]));
  }
*/

import { useComboBoxCore } from './internal';
import { useGenericId, useSharedStyle } from '../../_shared/hooks';
import { hasChildren, isSubChild } from '../../_shared/helpers';

import type { ComboBoxComposite, ComboBoxItem } from './internal';
import type {
  FC,
  ComponentPropsWithRef,
  /*RefObject,*/
  MutableRefObject,
  ReactElement,
} from 'react';

const useMutationObserver = (
  ref: MutableRefObject<HTMLElement | null>,
  callback: MutationCallback,
  options = {
    attributes: true,
    characterData: false,
    childList: false,
    subtree: false,
  }
) => {
  useEffect(() => {
    let observer: MutationObserver | null = null;
    if (ref.current) {
      observer = new window.MutationObserver(callback);
      observer.observe(ref.current, options);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);
};

type CustomElementTagProps<T extends React.ElementType> =
  ComponentPropsWithRef<T> & {
    as?: T;
  };

const Trigger = <I extends ComboBoxItem>({
  children,
  title,
  className = '',
  style,
  type = 'button',
  placeholder = '',
  onTriggerClick = () => undefined,
  composite = { selectedIndex: -1, selectedItem: null },
  ...props
}: Omit<React.ComponentProps<'div'>, 'onClick'> & {
  type?: 'button' | 'panel';
  placeholder?: string;
  composite?: ComboBoxComposite<I | null>;
  onTriggerClick?: () => void;
}) => {
  const getTriggerDisplay = (
    selectedItem: I | null,
    children: React.ReactNode,
    defaultText?: string
  ) => {
    const noChild = hasChildren(children, 0);
    const oneChild = hasChildren(children, 1);

    if (!noChild) {
      if (!selectedItem) {
        return 'Select an item...';
      }

      return oneChild && React.isValidElement<ComboBoxComposite<I | null>>(children)
        ? React.cloneElement<ComboBoxComposite<I | null>>(children, {
            selectedItem: selectedItem,
          })
        : null;
    }

    return selectedItem
      ? selectedItem?.text || 'Select an item...'
      : defaultText || 'Select an item...';
  };

  return (
    <>
      {type === 'button' ? (
        <button
          tabIndex={0}
          key={placeholder}
          onClick={() => {
            if (typeof onTriggerClick === 'function') {
              onTriggerClick();
            }
          }}
          className={className}
          title={title}
          role={type}
          style={style}
          type={type}
        >
          {getTriggerDisplay(composite.selectedItem, children, placeholder)}
        </button>
      ) : (
        <div
          className={className}
          style={style}
          title={title}
          {...props}
          onClick={() => {
            if (typeof onTriggerClick === 'function') {
              onTriggerClick();
            }
          }}
        >
          {getTriggerDisplay(composite.selectedItem, children, placeholder)}
        </div>
      )}
    </>
  );
};

const C_$$ListItem: FC<
  {
    disabled?: boolean;
    selected: boolean;
  } & CustomElementTagProps<'li'>
> = ({
  as: Component = 'li',
  children,
  className = '',
  style,
  selected,
  disabled,
  ...props
}) => {
  return (
    <Component
      className={className}
      data-selected={JSON.stringify(selected)}
      style={style}
      role="listitem"
      {...props}
      aria-disabled={disabled}
    >
      {children}
    </Component>
  );
};

type ComboBoxListItemProps = React.ComponentProps<typeof C_$$ListItem>;

const List = <I extends ComboBoxItem>({
  as: Component = 'ul',
  children,
  className = '',
  style,
  render,
  items = [],
  ListItem = C_$$ListItem,
  isMultiSelect = false,
  listItemClassName = '',
  onListItemClick = () => undefined,
  composite = { selectedIndex: -1, selectedItem: null },
  innerRef = () => undefined,
  ...props
}: {
  innerRef?: (node: HTMLOListElement | null) => void;
  'data-retract-classlist-item'?: string;
  listItemClassName?: string;
  items?: Array<I>;
  isMultiSelect?: boolean;
  composite?: ComboBoxComposite<I | null>;
  onListItemClick?: (indexPosition?: number) => void;
  render?: (
    item: I,
    selected: boolean,
    injectedChildNode?: React.ReactNode
  ) => React.ReactElement;
  ListItem:
    | React.ElementType
    | React.ComponentType<
        | ComboBoxListItemProps
        | (React.ComponentProps<'li'> & { selected: boolean; listitem: I })
      >;
} & CustomElementTagProps<'ul' | 'ol'> &
  Omit<React.ComponentProps<'ol'>, 'start' | 'reversed'>) => {
  const setSize = items.length;
  const noChild = hasChildren(children, 0);
  const renderSubChild = (
    isDefaultChild: boolean,
    $child: ReactElement,
    $index: number
  ) => {
    if (isDefaultChild) {
      return typeof render === 'function'
        ? render(
            items[$index],
            $index === composite.selectedIndex,
            $child.props.children
          )
        : items[$index].text;
    }

    return null;
  };

  return setSize > 0 ? (
    <>
      <Component
        className={`${props['data-retract-classlist-item'] === 'yes' ? '' : 'combo_list '}${className}`}
        style={style}
        {...props}
        role="listbox"
        aria-multiselectable={isMultiSelect}
        aria-activedescendant={
          composite.selectedIndex !== -1
            ? items[composite.selectedIndex].id
            : undefined
        }
        ref={innerRef}
      >
        {noChild
          ? items.map((item, index) => {
              const keyValue = String(
                (item.id || item.text) + '_' + index
              ) as React.Key;
              const selected = index === composite.selectedIndex;

              if (isSubChild(ListItem, 'C_$$ListItem')) {
                return (
                  <ListItem
                    id={item.id}
                    key={keyValue}
                    selected={selected}
                    onClick={() => onListItemClick(index)}
                    className={listItemClassName}
                    aria-setsize={setSize}
                    aria-posinset={index + 1}
                    aria-selected={
                      selected || isMultiSelect ? selected : undefined
                    }
                  >
                    {typeof render === 'function'
                      ? render(item, index === composite.selectedIndex)
                      : item.text}
                  </ListItem>
                );
              }

              return (
                /* @ts-ignore */
                <ListItem
                  key={keyValue}
                  listitem={item}
                  selected={selected}
                  onClick={() => onListItemClick(index)}
                  data-key-index={String(index)}
                  aria-setsize={setSize}
                  aria-posinset={index + 1}
                  aria-selected={
                    selected || isMultiSelect ? selected : undefined
                  }
                />
              );
            })
          : (React.isValidElement(children) &&
              React.Children.map(children, (child, _index) => {
                const isDefaultSubChild = isSubChild(child, 'C_$$ListItem');
                const newChild = renderSubChild(
                  isDefaultSubChild,
                  child,
                  _index
                );

                return React.cloneElement(
                  child.props.children,
                  newChild !== null
                    ? {
                        children: newChild,
                        selected: _index === composite.selectedIndex,
                        onClick: () => onListItemClick(_index),
                      }
                    : {
                        children: null,
                        selected: _index === composite.selectedIndex,
                        onClick: () => onListItemClick(_index),
                      }
                );
              })) ||
            null}
      </Component>
    </>
  ) : null;
};

type InjectedListProps<L> = {
  searchWrapperClassName?: string;
  searchInputClassName?: string;
  searchAlgorithmOption?: 'specific' | 'fuzzy' | 'complete';
  innerRef?: (node: HTMLOListElement | null) => void;
  'data-retract-classlist-item'?: string;
  isMultiSelect?: boolean;
  items?: Array<L>;
  composite?: ComboBoxComposite<L>;
  onListItemClick?: (indexPosition?: number) => void;
  render?: (
    item: L,
    selected: boolean,
    injectedChildNode?: React.ReactNode
  ) => React.ReactElement;
};

const SearchableList = <I extends ComboBoxItem>({
  as: Component = 'section',
  children,
  className = '',
  style,
  render,
  searchInputClassName,
  searchWrapperClassName,
  items = [],
  searchAlgorithmOption = 'specific',
  isMultiSelect = false,
  onListItemClick = () => undefined,
  composite = { selectedIndex: -1, selectedItem: null },
  innerRef = () => undefined,
  ...props
}: InjectedListProps<I> & CustomElementTagProps<'section'>) => {
  const oneChild = hasChildren(children, 1);
  const searchInputId = useGenericId();
  const searchInputName = `search-box__${searchInputId}__${Date.now()}`;
  const [controller, handleChange] = useTextFilteredList<I>(
    {
      text: '',
      list: items,
    },
    {
      filterTaskName: searchAlgorithmOption,
    }
  );
  const onSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    return handleChange(event, ['text']);
  };

  return (
    <section
      style={style}
      className={`combo_list ${className}`}
      {...props}
      role="group"
    >
      <div className={searchWrapperClassName} key={searchInputId} role="search">
        <input
          type="text"
          tabIndex={0}
          value={controller.text}
          onChange={onSearchChange}
          id={searchInputId}
          name={searchInputName}
          className={searchInputClassName}
          role="searchbox"
          aria-label="reactbusser-combobox_search:rc"
          aria-autocomplete="list"
        />
      </div>
      {(React.isValidElement(children) &&
        oneChild &&
        React.Children.map(children, (child) => {
          if (!isSubChild(child, 'List')) {
            return null;
          }

          if (React.isValidElement<InjectedListProps<I>>(child)) {
            return React.cloneElement(child, {
              innerRef,
              items: controller.list,
              onListItemClick,
              'data-retract-classlist-item': 'yes',
              render,
              isMultiSelect,
              composite,
            });
          }
        })) ||
        null}
    </section>
  );
};

const ComboBox = <I extends ComboBoxItem<unknown>>({
  as: Component = 'div',
  items = [],
  placeholder = '',
  onChange = () => undefined,
  onStateChanged = () => undefined,
  tabIndex,
  name,
  id,
  className = '',
  isMultiSelect = false,
  dropdownToggleClassName,
  children,
  ...props
}: {
  items: Array<I>;
  isMultiSelect?: boolean;
  dropdownToggleClassName?: string;
  onStateChanged?: (state: 'open' | 'closed' | 'disabled') => void;
  onChange: (valueItem: I) => void;
} & Pick<React.ComponentProps<'select'>, 'placeholder' | 'name'> &
  CustomElementTagProps<'div' | 'section'> &
  Omit<React.ComponentProps<'div'>, 'align'>) => {
  function renderChildren(
    $children: React.ReactNode,
    extraChildProps: {
      items: Array<I>;
      placeholder: string;
      composite: ComboBoxComposite<I>;
      onListItemClick: (indexPosition?: number) => void;
      onTriggerClick: () => void;
      dropdownRef: Map<string, HTMLElement>;
      isMultiSelect: boolean;
    },
    innerRef: (node?: HTMLOListElement) => void
  ) {
    const oneChild = hasChildren($children, 1);
    const noChild = hasChildren($children, 0);

    if (noChild || oneChild) {
      console.error(
        '[Error]: <ComboBox /> requires no less than 2 valid children; <ComboBox.Trigger /> and (<ComboBox.List /> or <ComboBox.SearchableList />)'
      );
      return null;
    }

    const childrenList = React.Children.toArray($children);

    if (typeof $children === 'object') {
      if ($children !== null && Array.isArray(childrenList)) {
        return childrenList.map((child) => {
          if (!React.isValidElement(child) || !('props' in child)) {
            return null;
          }

          switch (true) {
            case isSubChild(child, 'Trigger'):
              return React.cloneElement(
                child,
                Object.assign(
                  {},
                  {
                    onClick: extraChildProps.onTriggerClick,
                  },
                  pick(extraChildProps, ['placeholder', 'composite'])
                )
              );

            case isSubChild(child, 'List'):
            case isSubChild(child, 'SearchableList') && items.length > 0:
              return React.cloneElement(
                child,
                Object.assign(
                  {},
                  pick(extraChildProps, [
                    'items',
                    'onListItemClick',
                    'isMultiSelect',
                    'composite',
                  ]),
                  {
                    innerRef,
                  }
                )
              );

            default:
              if (items.length === 0) {
                return null;
              }
              return React.isValidElement<{ items: I[] }>(child)
                ? React.cloneElement(child, { items })
                : null;
          }
        });
      }
    }

    return null;
  }

  let element: HTMLElement | null = null;

  const comboBoxRef = useRef<HTMLDivElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const comboBoxId = useGenericId();
  const {
    composite,
    toggleOpenState,
    dropdownRef,
    handleKeys,
    setSelectedItem,
  } = useComboBoxCore<I>(items, comboBoxId, '$__dropdown:change:broadcast');
  const STYLESHEET_ID = 'react-busser-headless-ui_combo';
  const BASE_CSS = `
    .combo_list {
      display: none;
      opacity: 0;
      transition-property: display, opacity;
      transition-delay: 0s;
      transition-duration: 200ms;
      transition-timing-function: ease-in;
      transition-behavior: allow-discrete;
    }

    .combo_list[data-vertical-position-anchor="top"] {
      bottom: auto;
      top: 100%;
    }

    .combo_list[data-vertical-position-anchor="bottom"] {
      top: auto;
      bottom: 100%;
    }

    .combo_list[data-horizontal-position-anchor="left"] {
      right: auto;
      left: 0;
    }

    .combo_list[data-horizontal-position-anchor="right"] {
      left: auto;
      right: 0;
    }
  
    .combo_list.combo_show-list {
      display: block;
      opacity: 1;
    }
  `;
  useSharedStyle(STYLESHEET_ID, BASE_CSS);

  useEffect(() => {
    if (composite.selectedIndex === -1) {
      return;
    }

    if (composite.selectedItem) {
      if (hiddenInputRef.current) {
        hiddenInputRef.current.value = composite.selectedItem.value as string;
        onChange(composite.selectedItem as I);
      }
    }
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [composite.selectedIndex]);

  const innerRef = (node: HTMLOListElement | undefined) => {
    if (!node) {
      if (dropdownRef.has(comboBoxId)) {
        dropdownRef.delete(comboBoxId);
      }
    } else {
      element = node;
      if (!dropdownRef.has(comboBoxId)) {
        dropdownRef.set(comboBoxId, node);
      }
    }
  };

  useMutationObserver({ current: element }, (mutations) => {
    mutations.forEach(function (mutation) {
      if (
        mutation.type === 'attributes' &&
        mutation.attributeName === 'class'
      ) {
        const elem = mutation.target as HTMLElement;
        const canTriggerStateChangeEvent = elem.className !== '';

        if (!canTriggerStateChangeEvent) {
          return;
        }

        const currentState = elem.classList.contains(
          dropdownToggleClassName || 'combo_show-list'
        )
          ? 'open'
          : 'closed';

        if (comboBoxRef.current) {
          comboBoxRef.current.setAttribute(
            'aria-expanded',
            currentState === 'open' ? 'true' : 'false'
          );
        }

        onStateChanged(currentState);
      }
    });
  });

  return (
    <Component
      data-name={name}
      id={id}
      tabIndex={tabIndex}
      onKeyDown={handleKeys}
      className={className}
      {...props}
      role="combobox"
      aria-expanded={false}
      ref={comboBoxRef}
    >
      <>
        <input type="hidden" name={name} value={''} ref={hiddenInputRef} />
        {renderChildren(
          children,
          {
            items,
            placeholder,
            onTriggerClick: toggleOpenState,
            onListItemClick: setSelectedItem,
            composite: composite as ComboBoxComposite<I>,
            dropdownRef,
            isMultiSelect,
          },
          innerRef
        )}
      </>
    </Component>
  );
};

ComboBox.Trigger = Trigger;
ComboBox.List = List;
ComboBox.SearchableList = SearchableList;
ComboBox.ListItem = C_$$ListItem;

type ComboBoxProps = React.ComponentProps<typeof ComboBox>;
type ComboBoxListProps = React.ComponentProps<typeof List>;
type ComboBoxTriggerProps = React.ComponentProps<typeof Trigger>;

export type {
  ComboBoxProps,
  ComboBoxListProps,
  ComboBoxListItemProps,
  ComboBoxTriggerProps,
  ComboBoxItem,
};

const ComboBoxEvent = {
  DROPDOWN_CHANGE_BROADCAST: '$__dropdown:change:braodcast',
};

export { ComboBoxEvent };

export default ComboBox;
