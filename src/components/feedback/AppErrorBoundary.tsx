import React from 'react';

import { View } from 'react-native';

import { DayText, StateCard } from '@/design-system/daylight';

type Props = React.PropsWithChildren;
type State = { error: Error | null };

export class AppErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (__DEV__) {
      console.error('POS application rendering failed', error);
    }
  }

  private retry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <View
        accessibilityLiveRegion="assertive"
        style={{ flex: 1, justifyContent: 'center', padding: 22, gap: 12 }}
      >
        <StateCard
          tone="error"
          title="POS could not finish starting"
          body="Try loading the app again."
          actionLabel="Try again"
          onAction={this.retry}
        />
        {__DEV__ ? (
          <DayText variant="caption" color="textTertiary">
            {this.state.error.message}
          </DayText>
        ) : null}
      </View>
    );
  }
}
