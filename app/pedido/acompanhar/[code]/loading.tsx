export default function Loading() {
  return (
    <main
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-[#FBF2E4] font-[family-name:var(--font-manrope)]"
    >
      <div className="text-center">
        <span className="mx-auto block size-12 animate-spin rounded-full border-4 border-[#193511]/15 border-t-[#F89E09]" />
        <p className="mt-4 text-sm font-extrabold text-[#193511]">
          Carregando a página da loja…
        </p>
      </div>
    </main>
  );
}
