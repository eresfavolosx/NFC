import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('native Capacitor pin agrees with the iOS project and CLI', () => {
  const swift = readFileSync('ios/App/CapApp-SPM/Package.swift', 'utf8');
  const lock = JSON.parse(readFileSync('ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved'));
  const pin = lock.pins.find(p => p.identity === 'capacitor-swift-pm');
  const npm = JSON.parse(readFileSync('package-lock.json'));
  assert.equal(pin.state.version, npm.packages['node_modules/@capacitor/ios'].version);
  assert.ok(swift.includes('capacitor-swift-pm.git", exact: "' + pin.state.version + '"'));
});
