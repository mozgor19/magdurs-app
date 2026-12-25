import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:magdurs_preview/main.dart';

// Explicit opt-in. Only the local Wrangler fixture is used.
void main() {
  test(
    'Dart HTTP client, two sessions, local D1 and secure storage double',
    () async {
      FlutterSecureStorage.setMockInitialValues({});
      final vars = await File('../cloudflare/.local/test.vars').readAsString();
      final code = RegExp(r'CREATE_CODE=([a-f0-9]{64})')
          .firstMatch(vars)!
          .group(1)!;
      const origin = 'http://127.0.0.1:8787';
      const day = '2026-01-01';
      final room = randomId();
      final a = Clubs(() {})..day = day;
      final b = Clubs(() {})..day = day;
      addTearDown(a.close);
      addTearDown(b.close);
      await a.command('create', {
        'name': 'Ada',
        'title': 'Test',
        'key': code,
      }, link: GroupLink(origin, room, randomId(), 'Test'));
      expect(a.admin, true);
      final first = await a.command('invite', {});
      await a.command('cancel', {});
      final link = GroupLink(origin, room, randomId(), '');
      await expectLater(
        b.command('join', {
          'name': 'Bora',
          'invite': first['invite'],
        }, link: link),
        throwsA(isA<GroupError>()),
      );
      final invite = await a.command('invite', {});
      await b.command('join', {
        'name': 'Bora',
        'invite': invite['invite'],
      }, link: link);
      final restored = Clubs(() {});
      addTearDown(restored.close);
      await restored.load(day);
      expect(restored.mine?['name'], 'Bora');
      await a.command('save', {'game': 2, 'score': '600 m'});
      await restored.poll();
      expect(restored.friends['friend:Ada'].containsKey('krill'), false);
      await restored.command('save', {'game': 2, 'score': '500 m'});
      expect(restored.friends['friend:Ada']['krill'], '600 m');
      await a.poll();
      expect(a.friends['friend:Bora']['krill'], '500 m');
      await a.command('remove', {'target': 'Bora'});
      await restored.poll();
      expect(restored.active, isNull);
    },
    skip: !const bool.fromEnvironment('LOCAL_WORKER'),
  );
}
