import { createContext, useContext } from 'react'

/**
 * Como o app se refere a quem está usando.
 *
 * Num espaço de uma pessoa só, "💑 Nós" e "Nosso diário" passam a
 * mentir. A saída barata seria neutralizar a copy para todo mundo
 * ("Perfil", "Diário"), mas isso conserta o texto de quem está sozinho
 * apagando o afeto de quem não está — e o afeto é o motivo de o app
 * existir. Então cada tela diz as duas versões e escolhe na hora.
 *
 * As duas ficam lado a lado no ponto de uso, de propósito, e não numa
 * tabela central de strings: tabela central some do campo de visão de
 * quem está editando a tela, e é assim que copy apodrece.
 *
 * De brinde, um espaço que ganhe uma segunda pessoa vira plural sozinho.
 *
 * O que NÃO passa por aqui é o que acontece antes do login — título da
 * aba, manifesto do PWA, tela de entrar. Ali ainda não se sabe quem é a
 * pessoa, então é neutro para todos, inclusive para o casal.
 */
const Sozinho = createContext(false)

export const VozProvider = Sozinho.Provider

/**
 * `const dizer = useVoz()` e depois `dizer('Meu diário', 'Nosso diário')`.
 */
export function useVoz() {
  const sozinho = useContext(Sozinho)
  return (eu, nos) => (sozinho ? eu : nos)
}
