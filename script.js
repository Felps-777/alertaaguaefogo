/* AlertaÁgua e Fogo - script compartilhado por todas as páginas */
(function () {
    'use strict';

    var CHAVES = { usuarios: 'aaf_usuarios', sessao: 'aaf_sessao', local: 'aaf_local', denuncias: 'aaf_denuncias' };
    var LOCAL_PADRAO = { cidade: 'Rio Branco, Acre', bairro: 'Bairro Bosque' };

    /* ---------- Armazenamento ---------- */
    function ler(chave, padrao) {
        try {
            var v = JSON.parse(localStorage.getItem(chave));
            return v === null || v === undefined ? padrao : v;
        } catch (e) {
            return padrao;
        }
    }

    function salvar(chave, valor) {
        localStorage.setItem(chave, JSON.stringify(valor));
    }

    /* Hash simples da senha (SHA-256); se o navegador não suportar, usa base64 */
    async function protegerSenha(senha) {
        try {
            var dados = new TextEncoder().encode(senha);
            var hash = await crypto.subtle.digest('SHA-256', dados);
            return Array.from(new Uint8Array(hash)).map(function (b) {
                return b.toString(16).padStart(2, '0');
            }).join('');
        } catch (e) {
            return btoa(unescape(encodeURIComponent(senha)));
        }
    }

    /* ---------- Controle de acesso ---------- */
    var pagina = document.body.dataset.pagina;
    var sessao = ler(CHAVES.sessao, null);

    if (pagina === 'protegida') {
        if (!sessao) {
            window.location.replace('login.html');
            return;
        }
        document.body.classList.add('autenticado');
    }

    if (pagina === 'login' && sessao) {
        window.location.replace('painel_principal.html');
        return;
    }

    /* ---------- Localização exibida nas páginas ---------- */
    function nomeCompletoLocal(local) {
        var cidade = (local.cidade || '').split(',')[0];
        return cidade ? cidade + ' - ' + local.bairro : local.bairro;
    }

    function mostrarLocal() {
        var local = ler(CHAVES.local, LOCAL_PADRAO);
        document.querySelectorAll('[data-local-badge]').forEach(function (el) {
            el.textContent = '📍 ' + local.bairro;
        });
        document.querySelectorAll('[data-local-nome]').forEach(function (el) {
            el.textContent = local.bairro;
        });
        document.querySelectorAll('[data-local-completo]').forEach(function (el) {
            el.textContent = nomeCompletoLocal(local);
        });
    }

    mostrarLocal();

    /* ---------- Sair da conta ---------- */
    document.querySelectorAll('[data-sair]').forEach(function (el) {
        el.addEventListener('click', function (e) {
            e.preventDefault();
            localStorage.removeItem(CHAVES.sessao);
            window.location.href = 'login.html';
        });
    });

    /* ---------- Login e criação de conta ---------- */
    function mostrarMensagem(id, texto, tipo) {
        var el = document.getElementById(id);
        if (!el) return;
        el.textContent = texto;
        el.className = 'mensagem ' + (tipo || 'erro');
        el.hidden = false;
    }

    function iniciarSessao(usuario) {
        salvar(CHAVES.sessao, { nome: usuario.nome, email: usuario.email });
    }

    var abas = document.querySelectorAll('[data-aba]');
    abas.forEach(function (aba) {
        aba.addEventListener('click', function () {
            var alvo = aba.dataset.aba;
            abas.forEach(function (a) {
                a.classList.toggle('ativa', a === aba);
            });
            document.getElementById('painel-login').hidden = alvo !== 'login';
            document.getElementById('painel-cadastro').hidden = alvo !== 'cadastro';
        });
    });

    var formLogin = document.getElementById('form-login');
    if (formLogin) {
        formLogin.addEventListener('submit', async function (e) {
            e.preventDefault();
            var email = document.getElementById('login-email').value.trim().toLowerCase();
            var senha = await protegerSenha(document.getElementById('login-password').value);
            var usuario = ler(CHAVES.usuarios, []).find(function (u) {
                return u.email === email && u.senha === senha;
            });

            if (!usuario) {
                mostrarMensagem('msg-login', 'E-mail ou senha incorretos. Se ainda não tem conta, use a aba "Criar conta".');
                return;
            }
            iniciarSessao(usuario);
            window.location.href = 'painel_principal.html';
        });
    }

    var formCadastro = document.getElementById('form-cadastro');
    if (formCadastro) {
        formCadastro.addEventListener('submit', async function (e) {
            e.preventDefault();
            var nome = document.getElementById('cadastro-nome').value.trim();
            var email = document.getElementById('cadastro-email').value.trim().toLowerCase();
            var senha = document.getElementById('cadastro-senha').value;
            var confirmar = document.getElementById('cadastro-confirmar').value;
            var usuarios = ler(CHAVES.usuarios, []);

            if (senha.length < 6) {
                mostrarMensagem('msg-cadastro', 'A senha precisa ter pelo menos 6 caracteres.');
                return;
            }
            if (senha !== confirmar) {
                mostrarMensagem('msg-cadastro', 'As senhas não são iguais.');
                return;
            }
            if (usuarios.some(function (u) { return u.email === email; })) {
                mostrarMensagem('msg-cadastro', 'Já existe uma conta com esse e-mail. Use a aba "Entrar".');
                return;
            }

            var usuario = { nome: nome, email: email, senha: await protegerSenha(senha) };
            usuarios.push(usuario);
            salvar(CHAVES.usuarios, usuarios);
            iniciarSessao(usuario);
            window.location.href = 'loc.html';
        });
    }

    /* ---------- Localização (loc.html) ---------- */
    function textoSelecionado(id) {
        var select = document.getElementById(id);
        return select.options[select.selectedIndex].text;
    }

    var formLocal = document.getElementById('form-local');
    if (formLocal) {
        formLocal.addEventListener('submit', function (e) {
            e.preventDefault();
            var bairro = document.getElementById('input-neighborhood').value.trim();
            if (!bairro) {
                alert('Digite o nome do seu bairro.');
                return;
            }
            salvar(CHAVES.local, {
                cidade: textoSelecionado('select-city'),
                bairro: bairro
            });
            window.location.href = 'painel_principal.html';
        });
    }

    var formGps = document.getElementById('form-gps');
    if (formGps) {
        formGps.addEventListener('submit', function (e) {
            e.preventDefault();
            if (!navigator.geolocation) {
                alert('Seu navegador não suporta GPS. Selecione o bairro manualmente.');
                return;
            }
            navigator.geolocation.getCurrentPosition(function () {
                salvar(CHAVES.local, { cidade: '', bairro: 'Localização atual (GPS)' });
                window.location.href = 'painel_principal.html';
            }, function () {
                alert('Não foi possível obter sua localização. Selecione o bairro manualmente.');
            });
        });
    }

    /* ---------- Denúncia (formulariodenuncia.html) ---------- */
    var formDenuncia = document.getElementById('form-denuncia');
    if (formDenuncia) {
        var camposFogo = document.getElementById('campos-fogo');
        var camposAgua = document.getElementById('campos-agua');

        function ativarGrupo(grupo, ativo) {
            grupo.hidden = !ativo;
            grupo.querySelectorAll('input').forEach(function (input) {
                input.disabled = !ativo;
            });
        }

        function atualizarCategoria() {
            var agua = formDenuncia.querySelector('input[name="categoria"]:checked').value === 'agua';
            ativarGrupo(camposFogo, !agua);
            ativarGrupo(camposAgua, agua);

            var card = document.getElementById('card-denuncia');
            card.classList.toggle('card-agua', agua);
            card.classList.toggle('card-fogo', !agua);

            document.getElementById('rotulo-local').textContent = agua ? 'Localização *' : 'Localização do Foco *';
            document.getElementById('report-obs').placeholder = agua
                ? 'Ex: Está sem água desde ontem à noite, toda a rua está afetada...'
                : 'Ex: Fumaça densa muito perto das casas, começou há 20 minutos...';

            var botao = document.getElementById('btn-enviar');
            botao.textContent = agua ? '📤 Enviar Denúncia de Água' : '📤 Enviar Denúncia de Fogo';
            botao.classList.toggle('btn-primary', agua);
            botao.classList.toggle('btn-danger', !agua);
        }

        formDenuncia.querySelectorAll('input[name="categoria"]').forEach(function (r) {
            r.addEventListener('change', atualizarCategoria);
        });
        atualizarCategoria();

        formDenuncia.addEventListener('submit', function (e) {
            e.preventDefault();
            var categoria = formDenuncia.querySelector('input[name="categoria"]:checked').value;
            var anonima = document.getElementById('toggle-anonymous').checked;
            var escolhido = formDenuncia.querySelector(
                categoria === 'agua' ? 'input[name="situacao_agua"]:checked' : 'input[name="tipo_incidente"]:checked'
            );
            var denuncias = ler(CHAVES.denuncias, []);

            denuncias.push({
                categoria: categoria,
                detalhe: escolhido ? escolhido.value : '',
                local: document.getElementById('report-location-input').value.trim(),
                observacoes: document.getElementById('report-obs').value.trim(),
                denunciante: anonima || !sessao ? 'Anônimo' : sessao.email,
                data: new Date().toISOString()
            });
            salvar(CHAVES.denuncias, denuncias);

            alert('Denúncia enviada com sucesso. Obrigado por ajudar a comunidade!');
            window.location.href = 'painel_principal.html';
        });
    }
})();
