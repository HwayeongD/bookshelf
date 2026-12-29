# 나의 책장

네이버 블로그 독후감으로 이어지는 책장. https://hwayeongd.github.io/bookshelf/

## 책 추가하기
`books.json` 맨 뒤에 한 권을 추가하고 올리면, 몇 분 뒤 책장과 블로그용 그림(`/shelf.png`)이 새로 만들어진다.

```json
{ "title": "제목", "author": "저자", "isbn": "", "kind": "문학", "done": true, "review": "https://blog.naver.com/..." }
```

- `isbn`: 비워도 되지만, 적으면 책을 정확히 찾는다.
- `kind`: `문학` 또는 `인문`. 책등 사진이 없을 때 그림의 색과 글꼴을 정한다.
- `done`: 읽는 중이면 `false`(빨간 책갈피가 꽂힌다).
- `review`: 독후감 주소. 책을 누르면 여기로 이동한다.

## 네이버에 넣기
https://hwayeongd.github.io/bookshelf/naver/ 에서 위젯 코드와 고정글 그림을 받는다. 위젯은 최근 책부터 두 줄(최대 14권)을 보여 주고, 책이 바뀌면 저절로 바뀐다.

## 설정 (처음 한 번)
- Settings → Secrets and variables → Actions 에 `YES24_API_KEY` 저장
- Settings → Pages → Source 를 `GitHub Actions` 로 선택

책 정보와 책등 이미지는 예스24 Open API에서 가져온다. 출처 표기와 상품 링크는 약관상 필요하므로 지우지 않는다. API 키는 이 저장소의 파일에 적지 않는다.
