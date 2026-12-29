import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderDaylight } from '../testSupport';
import { Button } from './Button';
import { useConfirm, type Question } from './ConfirmDialog';

function Page({ question }: { question: Question }) {
  const { ask, dialog } = useConfirm();
  return (
    <>
      <Button label="Open" onPress={() => ask(question)} />
      {dialog}
    </>
  );
}
const press = async (name: string) => {
  await act(async () => fireEvent.press(screen.getByRole('button', { name })));
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('nothing happens before Delete, and Keep it closes', async () => {
  const run = jest.fn();
  renderDaylight(<Page question={{ title: 'Delete it?', action: 'Delete', run }} />, 'light');
  await press('Open');
  await press('Keep it');
  expect(run).not.toHaveBeenCalled();
  expect(screen.queryByText('Delete it?')).toBeNull();
});

test('it goes on only when it worked, and after the pop-up is gone', async () => {
  const run = jest
    .fn()
    .mockResolvedValueOnce('No signal.')
    .mockResolvedValueOnce(false)
    .mockResolvedValue(undefined);
  const after = jest.fn();
  renderDaylight(<Page question={{ title: 'Delete it?', action: 'Delete', run, after }} />, 'dark');
  await press('Open');
  await press('Delete');
  expect(screen.getByText('No signal.')).toBeTruthy();
  // The page behind says what went wrong.
  await press('Delete');
  expect(screen.queryByText('Delete it?')).toBeNull();
  act(() => void jest.advanceTimersByTime(1000));
  expect(after).not.toHaveBeenCalled();
  await press('Open');
  await press('Delete');
  expect(after).not.toHaveBeenCalled();
  act(() => void jest.advanceTimersByTime(400));
  expect(after).toHaveBeenCalledTimes(1);
});
