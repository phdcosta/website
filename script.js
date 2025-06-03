document.addEventListener('DOMContentLoaded', function () {
    const registrationForm = document.getElementById('registrationForm');
    if (registrationForm) {
        registrationForm.addEventListener('submit', function (event) {
            event.preventDefault(); // Previne o envio padrão do formulário

            const nomeCompletoInput = document.getElementById('nomeCompleto');
            const emailInput = document.getElementById('email');

            const nomeCompleto = nomeCompletoInput.value.trim();
            const email = emailInput.value.trim();

            // Validação do Nome
            if (nomeCompleto === '') {
                alert('Por favor, preencha o seu Nome Completo.');
                nomeCompletoInput.focus();
                return;
            }

            // Validação do Email
            if (email === '') {
                alert('Por favor, preencha o seu Email.');
                emailInput.focus();
                return;
            }

            const emailPattern = /\S+@\S+\.\S+/;
            if (!emailPattern.test(email)) {
                alert('Por favor, insira um endereço de email válido.');
                emailInput.focus();
                return;
            }

            // Se todas as validações passarem
            alert('Inscrição (simulada) enviada com sucesso! Não se esqueça de realizar o pagamento via PIX e enviar o comprovante.');

            // Opcional: Limpar os campos do formulário após o envio bem-sucedido
            registrationForm.reset();
            // Ou manualmente:
            // nomeCompletoInput.value = '';
            // emailInput.value = '';
        });
    } else {
        console.error("Elemento do formulário 'registrationForm' não encontrado.");
    }
});
