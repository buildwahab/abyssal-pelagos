// The negative frame numbers are real piloting before the recording starts.
// Click Begin, engage thrust and lift, then record one continuous 24.7 s take.
// No scene, position, progress or camera edits.
export const FPS = 30,
  LENGTH = 741,
  START = -28
export const inputs = [
  [START, 'begin'],
  [-14, 'down', 'Shift'],
  [-12, 'down', 'w'],
  [-9, 'down', 'r'],
  [2, 'down', 'd'],
  [6, 'up', 'd'],
  [15, 'down', 'a'],
  [18, 'up', 'r'],
  [20, 'up', 'a'],
  [41, 'up', 'w'],
  [41, 'tap', 'Space'],
  [111, 'tap', 'g'],
  [115, 'tap', 'l'],
  [116, 'down', 'w'],
  [162, 'tap', 'l'],
  [176, 'up', 'w'],
  [197, 'tap', 'Space'],
  [242, 'tap', 'g'],
  // Steer and use lateral thrust to follow the front edge of the service
  // platform. Reacquire the chimneys once clear of the lab.
  [247, 'down', 'd'],
  [271, 'down', 'e'],
  [282, 'up', 'd'],
  [282, 'down', 'w'],
  [304, 'down', 'a'],
  [321, 'up', 'a'],
  [335, 'up', 'e'],
  [347, 'tap', 'g'],
  [376, 'up', 'w'],
  [376, 'tap', 'Space'],
  [431, 'down', 'w'],
  [666, 'up', 'w'],
  [666, 'up', 'Shift'],
]
export async function control(page, [frame, action, key]) {
  switch (action) {
    case 'begin':
      return page.getByRole('button', { name: 'Begin dive' }).click()
    case 'tap':
      return page.keyboard.press(key)
    case 'down':
      return page.keyboard.down(key)
    case 'up':
      return page.keyboard.up(key)
    default:
      throw new Error('Unknown input at frame ' + frame)
  }
}
