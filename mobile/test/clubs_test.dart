import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:magdurs_preview/main.dart';

void main() {
  test('Origin and redirect safety', () {
    for (final input in [
      'http://example.org',
      'https://foo@bar.com',
      'https://host/path',
      'https://host?x',
      'file:///foo',
    ]) {
      expect(() => apiOrigin(input), throwsFormatException);
    }
    expect(apiOrigin('https://example.org/'), 'https://example.org');
  });
  testWidgets('active, hidden and game polling, spoiler and revoked state', (
    tester,
  ) async {
    FlutterSecureStorage.setMockInitialValues({});
    final calls = <Map<String, dynamic>>[];
    bool revoked = false;
    final c = Clubs(
      () {},
      transport: (origin, data) async {
        calls.add(data);
        if (revoked) throw const GroupError('revoked', 403);
        if (data.containsKey('wait')) return {'unchanged': true};
        return {
          'version': '1',
          'players': [
            {
              'name': 'Ada',
              'me': true,
              'scores': ['3/6', '', '', ''],
            },
            {
              'name': 'Bora',
              'me': false,
              'scores': ['4/6', 'X/6', '', ''],
            },
          ],
        };
      },
    );
    addTearDown(c.close);
    c.active = GroupLink('https://example.org', randomId(), randomId(), 'Test');
    c.day = '2026-01-01';
    await c.poll();
    expect(c.friends['friend:Bora'], {'name': 'Bora', 'tr': '4/6'});
    await tester.pump(const Duration(seconds: 8));
    expect(calls.last['wait'], '1');
    await tester.pump(const Duration(seconds: 10));
    expect(calls.length, 2);
    c.visible(false);
    await tester.pump(const Duration(minutes: 2));
    expect(calls.length, 2);
    c.playing = true;
    c.visible(true);
    await tester.pump(const Duration(minutes: 2));
    expect(calls.length, 2);
    c.playing = false;
    c.refreshDay('2026-01-02');
    await tester.pump();
    expect(calls.last.containsKey('wait'), false);
    revoked = true;
    await c.poll();
    expect(c.enabled, false);
    expect(c.snapshot, isNull);
  });
}
