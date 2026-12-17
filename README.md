# plain-to-clash

Пять отдельных наборов правил из [Flowseal/zapret-discord-youtube](https://github.com/Flowseal/zapret-discord-youtube/tree/main/lists) для Mihomo и Clash Premium. Проверка обновлений каждые 6 часов. Названия ведут к исходникам, размеры в байтах — к готовым файлам.

Список | behavior | Записей | TXT | YAML | MRS | Экономия MRS относительно YAML
---|---|---:|---:|---:|---:|---:
[flowseal-general](https://github.com/Flowseal/zapret-discord-youtube/blob/main/lists/list-general.txt) | domain | 60 | [1120](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/txt/flowseal-general.txt) | [1489](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/yaml/flowseal-general.yaml) | [818](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/mrs/flowseal-general.mrs) | 45.1%
[flowseal-google](https://github.com/Flowseal/zapret-discord-youtube/blob/main/lists/list-google.txt) | domain | 22 | [475](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/txt/flowseal-google.txt) | [616](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/yaml/flowseal-google.yaml) | [348](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/mrs/flowseal-google.mrs) | 43.5%
[flowseal-exclude](https://github.com/Flowseal/zapret-discord-youtube/blob/main/lists/list-exclude.txt) | domain | 131 | [1892](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/txt/flowseal-exclude.txt) | [2687](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/yaml/flowseal-exclude.yaml) | [1243](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/mrs/flowseal-exclude.mrs) | 53.7%
[flowseal-ipset-all](https://github.com/Flowseal/zapret-discord-youtube/blob/main/lists/ipset-all.txt.backup) | ipcidr | 33336 | [543904](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/txt/flowseal-ipset-all.txt) | [743929](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/yaml/flowseal-ipset-all.yaml) | [161507](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/mrs/flowseal-ipset-all.mrs) | 78.3%
[flowseal-ipset-exclude](https://github.com/Flowseal/zapret-discord-youtube/blob/main/lists/ipset-exclude.txt) | ipcidr | 13 | [149](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/txt/flowseal-ipset-exclude.txt) | [236](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/yaml/flowseal-ipset-exclude.yaml) | [122](https://raw.githubusercontent.com/Eptiy/plain-to-clash/main/rules/mrs/flowseal-ipset-exclude.mrs) | 48.3%

Количество записей указано после удаления повторов. Отрицательная экономия означает, что MRS больше YAML.

## Подключение к Mihomo и Nikki

Перенесите нужные записи из [providers.yaml](providers.yaml) в раздел `rule-providers`. Добавьте правила перед `MATCH`. Пример для существующей группы `WARP`:

```yaml
rules:
  - RULE-SET,flowseal-google,WARP
  - RULE-SET,flowseal-general,WARP
```

Список Google содержит и другие сервисы. Домены могут повторяться в разных наборах. Первое совпадение определяет маршрут. Для отдельной маршрутизации по IP можно добавить `RULE-SET,flowseal-ipset-all,WARP,no-resolve`. Этот набор включает крупные общие сети и может затронуть другие сайты.

Исключения публикуются отдельно. Если для них нужен прямой маршрут, поставьте правила с `DIRECT` выше основных. Они повлияют и на последующие правила.

## Форматы

- TXT — `format: text` для Mihomo. Обычный домен включает поддомены (`+.example.org`), а `^dns.google` превращается в точное имя `dns.google`.
- YAML — `payload` для Clash Premium и Mihomo. Сохраняйте тип `behavior` из таблицы.
- MRS — двоичный формат Mihomo. IP-сети берутся из `ipset-all.txt.backup`. Оба IP-набора поддерживают IPv4 и IPv6.

## Сборка

Нужны Node.js 22+, Git, curl и Mihomo v1.19.35 в PATH (либо путь в переменной `MIHOMO`). Запустите `node build.mjs`. Для повторной сборки из локальных файлов в `.build` добавьте `--offline`.

Сборка скачивает файлы из одного коммита, проверяет записи, компилирует TXT и YAML, сравнивает MRS и проверяет обратное преобразование. При ошибке публикация отменяется. Если список уменьшился более чем на 30%, проверьте источник и запустите Actions вручную с параметром `allow_shrink`. Пустые списки и одиночная IP-заглушка запрещены всегда.

[Лицензия и авторство исходных списков](LICENSE-Flowseal.txt).
