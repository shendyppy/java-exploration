# Java untuk Developer Node.js — Mapping Mental

Kalau kamu paham TypeScript/JS, banyak konsep Java jadi mirip. Ini padanan cepatnya.

## Struktur file & modul

| JS/TS | Java |
|-------|------|
| `import { X } from './y'` | `import com.smbc.banking.Y;` |
| `export class Foo` | `public class Foo` (satu file = satu public class, nama file = nama class) |
| `const/let` | `final Type name` / `var name` (Java 10+) |
| `package.json` | `pom.xml` (Maven) atau `build.gradle` |

## Tipe data

| JS | Java |
|----|------|
| `number` | `int`, `long`, `double`, `BigDecimal` |
| `string` | `String` |
| `boolean` | `boolean` |
| `null / undefined` | `null` |
| `Array<T>` | `List<T>` (interface), `ArrayList<T>` (implementasi) |
| `Map` | `Map<K,V>` interface, `HashMap<K,V>` implementasi |
| `Set` | `Set<T>`, `HashSet<T>` |

**Java itu statically typed** — tipe wajib jelas di compile time. Ini kelebihan buat kode besar (typo langsung ketahuan).

## Class & OOP

```java
// TS
class Account {
  balance: number = 0;
  debit(amount: number) { this.balance -= amount; }
}

// Java
public class Account {
    private BigDecimal balance = BigDecimal.ZERO;
    public void debit(BigDecimal amount) { this.balance = this.balance.subtract(amount); }
}
```

- **Access modifier**: `public`, `private`, `protected`, package-private (default kalau tidak ada).
- **Constructor**: nama sama dengan class, tidak ada return type.
- **`this`**: sama seperti JS.
- **`super`**: panggil constructor parent.
- **Inheritance**: `class Child extends Parent`.
- **Interface**: `class Foo implements Bar` — Java bisa multi-implement.

## Lombok — supaya kamu tidak nulis getter/setter

Kalau lihat annotation `@Getter @Setter @NoArgsConstructor @Builder`, itu Lombok. Compile-time code gen. Contoh:
```java
@Getter @Setter
public class User {
    private String email;   // Lombok generate getEmail() + setEmail()
}
```

## Enum

Enum di Java jauh lebih powerful daripada JS/TS. Bisa punya field & method:
```java
public enum AccountStatus {
    ACTIVE, FROZEN, CLOSED;
}
```

## Exception

- Semua exception extends `Throwable`.
- `Error` (JVM level, JANGAN catch) vs `Exception`.
- Di dalam `Exception`: `RuntimeException` (unchecked) vs yang lain (checked).
- **Checked** wajib di-`throws` atau `try/catch`. **Unchecked** tidak wajib.

```java
try {
    doSomething();
} catch (IOException e) {
    // handle
} finally {
    // always run
}
```

## Optional (mirip Maybe/Option di FP)

```java
Optional<User> maybe = userRepository.findByEmail(email);
User user = maybe.orElseThrow(() -> new RuntimeException("not found"));
```

## Collections + Stream API

Stream = pipeline lazy, mirip `.map().filter().reduce()` di JS.

```java
List<AccountResponse> result = accountRepository.findByUserId(userId).stream()
    .filter(a -> a.getStatus() == AccountStatus.ACTIVE)
    .map(AccountResponse::from)   // method reference, mirip `AccountResponse.from`
    .toList();
```

Lambda syntax: `x -> x * 2`, `(a, b) -> a + b`. Kalau body >1 line: `x -> { ... return y; }`.

## Generics

Sama seperti TypeScript:
```java
public <T> ApiResponse<T> ok(T data) { ... }
public interface JpaRepository<T, ID> { ... }
```

## Record (Java 14+)

Class immutable ringkas untuk data holder:
```java
public record OtpEntry(String otp, Instant expiredAt) {}
// setara class dengan final fields, constructor, equals, hashCode, toString
```

## String

- `equals()` untuk konten, `==` untuk reference.
- Interpolation? Pakai `String.format("%s harga %d", name, price)` atau **text block** `"""..."""` (Java 15+).
- Concat pakai `+` tetap bisa, tapi untuk loop besar pakai `StringBuilder`.

## Common Interview Trap

1. **String pool** — `"foo" == "foo"` bisa `true` (string literal di-pool), `new String("foo") == "foo"` `false`.
2. **Autoboxing** — `Long a = 128L; Long b = 128L; a == b` bisa `false` karena bukan integer cache range.
3. **`switch`** — sejak Java 14 ada `switch expression`:
```java
String label = switch (status) {
    case ACTIVE -> "Aktif";
    case FROZEN -> "Dibekukan";
    case CLOSED -> "Ditutup";
};
```
4. **Immutability** — `String`, wrapper types (`Integer`, `Long`), `BigDecimal` semua immutable. Method `add()`/`subtract()` mengembalikan instance baru, TIDAK mengubah original.

```java
BigDecimal a = new BigDecimal("10");
a.add(new BigDecimal("5"));   // ini TIDAK ubah a — hasilnya dibuang!
a = a.add(new BigDecimal("5")); // begini yang benar
```

## Tools yang wajib bisa

- **Maven**: `mvn spring-boot:run`, `mvn test`, `mvn package`.
- **Debug**: pakai IntelliJ IDEA Community (gratis) atau VS Code + Java Extension Pack.
- **IntelliJ shortcuts** yang berguna:
  - `Ctrl+B` / `Cmd+B`: go to definition
  - `Ctrl+N` / `Cmd+O`: open class by name
  - `Alt+Enter` / `Option+Enter`: quick fix
  - `Shift+Shift`: search anything
