import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:magdurs_preview/main.dart' as app;

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  testWidgets('entry, confirmed import, replay, share, restart, day boundary', (
    t,
  ) async {
    var date = '2026-01-01',
        sent = '',
        clipboard =
            'Mağdurs • 2026-01-01\nBora\n\nWordle TR  5/6\nWordle EN  X/6\nKrillion  600 m\nNadidle  —';
    t.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async =>
          call.method == 'Clipboard.getData' ? {'text': clipboard} : null,
    );
    Future<void> settle() => t.pumpAndSettle();
    Future<void> tap(String s) async {
      final f = find.text(s);
      await t.ensureVisible(f);
      await settle();
      await t.tap(f);
      await settle();
    }

    Future<void> start() async {
      await t.pumpWidget(app.Magdurs(clock: () => date, send: (s) => sent = s));
      await settle();
    }

    Future<void> edit(String game, String value) async {
      final f = find.byKey(ValueKey('edit-$game'));
      await t.ensureVisible(f);
      await t.tap(f);
      await settle();
      await t.enterText(find.byType(TextField), value);
      await tap('Kaydet');
    }

    app.main();
    await settle();
    expect(find.text('Mağdurs'), findsOneWidget);
    await tap('Adını gir');
    await t.enterText(find.byType(TextField), 'Ada');
    await tap('Adı kaydet');
    await t.pumpWidget(const SizedBox());
    await start();
    await edit('tr', '9/6');
    expect(find.text('Sonucu kontrol et'), findsOneWidget);
    await tap('Vazgeç');
    await edit('tr', '3/6');
    await edit('tr', '4/6');
    for (int n = 0; n < 2; n++) {
      await tap('Sonuç içe aktar');
      await tap('Panodan al');
      expect(find.textContaining('600 m'), findsNothing);
      await tap('İçe aktarmayı onayla');
    }
    expect(find.text('Bora'), findsOneWidget);
    expect(find.text('5/6'), findsOneWidget);
    expect(find.text('600 m'), findsNothing);
    expect(find.textContaining('1/4 oyun'), findsOneWidget);
    await tap('Paylaşım önizlemesi');
    expect(sent, isEmpty);
    await tap('Paylaş');
    expect(
      sent,
      'Mağdurs • 2026-01-01\nAda\n\nWordle TR  4/6\nWordle EN  —\nKrillion  —\nNadidle  —',
    );
    await tap('Kapat');
    clipboard = clipboard.replaceFirst('600 m', 'yanıt');
    await tap('Sonuç içe aktar');
    await tap('Panodan al');
    expect(find.textContaining('geçerli mesajı'), findsOneWidget);
    await tap('Vazgeç');
    await t.pumpWidget(const SizedBox());
    final stored = (await SharedPreferences.getInstance()).getString(
      'magdurs.v1',
    )!;
    SharedPreferences.setMockInitialValues({'magdurs.v1': stored});
    await start();
    expect(find.text('Bora'), findsOneWidget);
    await edit('krill', '500');
    expect(find.text('600 m'), findsOneWidget);
    date = '2026-01-02';
    await t.pump(const Duration(seconds: 6));
    await settle();
    expect(find.textContaining('0/4 oyun'), findsOneWidget);
    expect(find.text('Bora'), findsNothing);
    final prev = find.byTooltip('Önceki gün');
    await t.ensureVisible(prev);
    await t.tap(prev);
    await settle();
    expect(find.textContaining('2/4 oyun'), findsOneWidget);
    expect(find.text('600 m'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
  });
  testWidgets('game surfaces and fallback', (t) async {
    await t.pumpWidget(
      app.Magdurs(
        surface: (g, onScore) => TextButton(
          onPressed: () => onScore(g.index < 2 ? '2/6' : '300 m'),
          child: const Text('Test sonucu'),
        ),
      ),
    );
    await t.pumpAndSettle();
    for (final g in app.Game.values) {
      final button = find.byKey(ValueKey('play-${g.name}'));
      await t.ensureVisible(button);
      await t.tap(button);
      await t.pumpAndSettle();
      if (g == app.Game.tr) {
        await t.tap(find.text('Sonucu elle gir'));
        await t.pumpAndSettle();
        await t.enterText(find.byType(TextField), 'X/6');
      } else {
        await t.tap(find.text('Test sonucu'));
        await t.pumpAndSettle();
        await t.tap(find.textContaining('Sonucu incele'));
        await t.pumpAndSettle();
      }
      await t.tap(find.text('Kaydet'));
      await t.pumpAndSettle();
    }
    expect(find.textContaining('4/4 oyun'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
  });
  test('personal messages only return scores', () {
    expect(app.Game.tr.fromShare('Wordle Türkçe 123 3/6\n🟩'), '3/6');
    expect(app.Game.en.fromShare('Wordle 1,231 X/6*'), 'X/6');
    expect(app.Game.krill.fromShare('Krillion #52 4,580m'), '4580 m');
    expect(app.Game.nad.fromShare('Nadidle 1234 m'), '1234 m');
    expect(app.Game.en.fromShare('2/6 3/6'), isNull);
    expect(app.Game.tr.fromShare('cevap'), isNull);
  });
  test('exact origins and valid results', () {
    for (final g in app.Game.values) {
      expect(g.accepts(g.url), isTrue);
      for (final url in [
        '${g.url}#other',
        '${g.url}?archive=1',
        g.url.replaceFirst('https', 'http'),
        g.url.replaceFirst('://', '://example.org/'),
        null,
      ]) {
        expect(g.accepts(url), isFalse);
      }
      expect(g.valid('gizli cevap'), isNull);
    }
  });
}
