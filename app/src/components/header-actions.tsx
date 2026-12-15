import { Stack } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { Button, Menu } from 'heroui-native';
import type { ReactNode } from 'react';

import { Glyph } from './glyph';

export interface HeaderButton {
  label: string;
  onPress?: () => void;
  /** prominent: the screen's main action; done: dismiss; plain: anything else. */
  style?: 'prominent' | 'done' | 'plain';
  /** iOS only; Android always shows the text label. When set, iOS shows just the icon. */
  icon?: SFSymbol;
  disabled?: boolean;
}

export interface HeaderMenuItem {
  label: string;
  onPress: () => void;
  /** iOS only. */
  icon?: SFSymbol;
  destructive?: boolean;
}

export interface HeaderMenu {
  /** Accessibility label of the menu button. */
  label: string;
  items: HeaderMenuItem[];
  disabled?: boolean;
}

export type HeaderItem = HeaderButton | HeaderMenu;

const isMenu = (item: HeaderItem): item is HeaderMenu => 'items' in item;

/**
 * Header buttons that work on both platforms. iOS renders native `Stack.Toolbar` items; Android's
 * `Stack.Toolbar` needs image sources and renders nothing otherwise, so there the same items become
 * labelled HeroUI buttons and a HeroUI menu in `headerLeft` / `headerRight`.
 */
export function HeaderActions({ left, right }: { left?: HeaderItem[]; right?: HeaderItem[] }) {
  if (process.env.EXPO_OS === 'android') {
    return (
      <Stack.Screen
        options={{
          headerLeft: left?.length ? () => <AndroidItems items={left} /> : undefined,
          headerRight: right?.length ? () => <AndroidItems items={right} /> : undefined,
        }}
      />
    );
  }
  return (
    <>
      {left?.length ? <Stack.Toolbar placement="left">{left.map(toolbarItem)}</Stack.Toolbar> : null}
      {right?.length ? <Stack.Toolbar placement="right">{right.map(toolbarItem)}</Stack.Toolbar> : null}
    </>
  );
}

function toolbarItem(item: HeaderItem): ReactNode {
  if (isMenu(item)) {
    return (
      <Stack.Toolbar.Menu key={item.label} icon="ellipsis" accessibilityLabel={item.label} disabled={item.disabled}>
        {item.items.map((i) => (
          <Stack.Toolbar.MenuAction key={i.label} icon={i.icon} destructive={i.destructive} onPress={i.onPress}>
            {i.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    );
  }
  const variant = item.style === 'prominent' ? 'prominent' : item.style === 'done' ? 'done' : undefined;
  return item.icon ? (
    <Stack.Toolbar.Button key={item.label} icon={item.icon} accessibilityLabel={item.label} variant={variant} disabled={item.disabled} onPress={item.onPress} />
  ) : (
    <Stack.Toolbar.Button key={item.label} variant={variant} disabled={item.disabled} onPress={item.onPress}>
      {item.label}
    </Stack.Toolbar.Button>
  );
}

function AndroidItems({ items }: { items: HeaderItem[] }) {
  return (
    <>
      {items.map((item) =>
        isMenu(item) ? (
          <Menu key={item.label}>
            <Menu.Trigger accessibilityLabel={item.label} isDisabled={item.disabled} className="h-10 w-10 items-center justify-center rounded-full">
              <Glyph name="more" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Overlay />
              <Menu.Content presentation="popover" width={220} placement="bottom" align="end">
                {item.items.map((i) => (
                  <Menu.Item key={i.label} variant={i.destructive ? 'danger' : undefined} onPress={i.onPress}>
                    <Menu.ItemTitle>{i.label}</Menu.ItemTitle>
                  </Menu.Item>
                ))}
              </Menu.Content>
            </Menu.Portal>
          </Menu>
        ) : (
          <Button
            key={item.label}
            size="sm"
            variant={item.style === 'prominent' ? 'primary' : 'ghost'}
            isDisabled={item.disabled}
            onPress={item.onPress}
            accessibilityLabel={item.label}
          >
            <Button.Label>{item.label}</Button.Label>
          </Button>
        ),
      )}
    </>
  );
}
